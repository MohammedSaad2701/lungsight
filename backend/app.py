import logging
from contextlib import asynccontextmanager
from io import SEEK_END
from pathlib import Path
from typing import BinaryIO, List, Tuple

from anyio import CapacityLimiter, to_thread
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps
from PIL.Image import open as open_pillow_image
from pydantic import BaseModel, Field

BACKEND_DIR = Path(__file__).resolve().parent
MODEL_PATH = BACKEND_DIR / "models" / "best_model.pt"
FRONTEND_DIST = BACKEND_DIR.parent / "frontend" / "dist"
MAX_UPLOAD_BYTES = 20 * 1024 * 1024
MAX_IMAGE_PIXELS = 25_000_000
PIXEL_LIMIT_MESSAGE = "Choose an image of 25 megapixels or smaller."

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class Detection(BaseModel):
    box: Tuple[float, float, float, float] = Field(
        description="Center x, center y, width and height in pixels after EXIF orientation."
    )
    confidence: float = Field(ge=0, le=1)
    class_id: int = Field(serialization_alias="class")
    class_name: str


class PredictionResponse(BaseModel):
    success: bool = True
    predictions: List[Detection]
    message: str


def load_model():
    if not MODEL_PATH.is_file():
        logger.error("Detection model file is missing at %s", MODEL_PATH)
        return None

    try:
        from ultralytics import YOLO

        return YOLO(MODEL_PATH)
    except Exception:
        logger.exception("Could not load the detection model from %s", MODEL_PATH)
        return None


@asynccontextmanager
async def lifespan(application: FastAPI):
    application.state.model = await to_thread.run_sync(load_model)
    # Wait for the shared predictor before allocating a worker and decoding an RGB image.
    application.state.inference_limit = CapacityLimiter(1)
    yield


app = FastAPI(title="Pulmonary Nodule Detection API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if FRONTEND_DIST.is_dir():
    app.mount("/ui", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")


@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def read_root():
    index = FRONTEND_DIST / "index.html"
    if not index.is_file():
        return HTMLResponse(
            "<h1>Frontend build required</h1>"
            "<p>Run <code>npm ci</code> and <code>npm run build</code> in "
            "<code>frontend/</code>, then restart FastAPI.</p>",
            status_code=503,
        )
    return FileResponse(index, media_type="text/html", headers={"Cache-Control": "no-cache"})


def require_model(request: Request):
    model = request.app.state.model
    if model is None:
        raise HTTPException(status_code=503, detail="The detection model is unavailable. Check the server logs.")
    return model


@app.get("/health")
async def health(request: Request):
    """Report whether the trained model loaded at startup."""
    require_model(request)
    return {"status": "ready"}


def read_image(stream: BinaryIO) -> Image.Image:
    try:
        # Use Pillow's decoder directly. Newer Ultralytics releases wrap Image.open
        # and can try to install an optional plugin when decoding fails.
        with open_pillow_image(stream) as source:
            if source.width * source.height > MAX_IMAGE_PIXELS:
                raise HTTPException(status_code=413, detail=PIXEL_LIMIT_MESSAGE)
            image = ImageOps.exif_transpose(source)
            return image if image.mode == "RGB" else image.convert("RGB")
    except Image.DecompressionBombError as exc:
        raise HTTPException(status_code=413, detail=PIXEL_LIMIT_MESSAGE) from exc
    except (OSError, ValueError, SyntaxError, EOFError) as exc:
        raise HTTPException(status_code=400, detail="The uploaded file could not be read as an image.") from exc


def detect(model, image: Image.Image) -> List[Detection]:
    predictions = []
    for result in model(image, verbose=False):
        for box in result.boxes:
            class_id = int(box.cls[0])
            predictions.append(
                Detection(
                    box=box.xywh[0].tolist(),
                    confidence=float(box.conf[0]),
                    class_id=class_id,
                    class_name=result.names[class_id],
                )
            )
    return predictions


def analyze_upload(model, stream: BinaryIO) -> List[Detection]:
    with read_image(stream) as image:
        try:
            return detect(model, image)
        except Exception as exc:
            logger.exception("Model inference failed")
            raise HTTPException(status_code=500, detail="The model could not analyze the image.") from exc


@app.post("/predict/")
async def predict(request: Request, file: UploadFile = File(...)) -> PredictionResponse:
    media_type = (file.content_type or "").partition(";")[0].strip().lower()
    if media_type and media_type != "application/octet-stream" and not media_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image.")

    size = file.size
    if size is None:
        size = await to_thread.run_sync(file.file.seek, 0, SEEK_END)
        await file.seek(0)
    if size > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Choose an image that is 20 MB or smaller.")
    if size == 0:
        raise HTTPException(status_code=400, detail="This file is empty. Choose another image.")

    model = require_model(request)
    predictions = await to_thread.run_sync(
        analyze_upload, model, file.file, limiter=request.app.state.inference_limit
    )
    count = len(predictions)
    label = "nodule" if count == 1 else "nodules"
    return PredictionResponse(predictions=predictions, message=f"Found {count} {label}")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
