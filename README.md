# LungSight - Pulmonary Nodule Detection

LungSight is a research app for reviewing regions flagged by a YOLOv8 model on chest X-rays. The React viewer displays the uploaded image alongside the model’s findings and confidence scores.

## Demo

<video src="frontend/src/video/lungsight.mov" controls muted></video>

## Setup

Use Node.js 20.19+ in the 20.x line or Node.js 22.12+. Use a Python version supported by PyTorch. The workspace was verified with Python 3.14.

From the project directory, install the backend requirements and build the frontend.

```bash
python -m pip install -r backend/requirements.txt
npm --prefix frontend ci
npm --prefix frontend run build
python backend/app.py
```

FastAPI serves the React app and prediction API on port 8000. [Open LungSight](http://localhost:8000)

## Review a scan

1. Select **Browse image** or drop one chest X-ray into the upload area. Analysis starts automatically. Images can be up to 20 MB and 25 megapixels.
2. Switch between **Original** and **Annotated** and use the zoom controls to inspect a region.
3. Adjust **Minimum confidence** to filter the findings. Select a finding to highlight its box. Use the arrows in the findings panel when the list spans multiple pages.
4. Select **Cancel** during analysis or **New scan** after it finishes. Both controls appear above the findings panel.

## Frontend development

Keep FastAPI running on port 8000 and run `npm run dev` from `frontend/`. Open the URL Vite prints. Vite proxies prediction requests to FastAPI. Run `npm run build` again before serving your UI changes through FastAPI.

## Deploy the backend to Render

Connect the repository to a Render **Web Service** with the **Python** runtime. Include `backend/models/best_model.pt` in the repository so the model is available at startup.

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Build Command | `pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu && pip install -r requirements.txt` |
| Start Command | `uvicorn app:app --host 0.0.0.0 --port "$PORT"` |
| Health Check Path | `/health` |

Use `/health` to check model readiness and `/docs` to try a prediction on the deployed backend. If you deploy React separately, configure the frontend host to proxy `/predict/` to the Render service.

## Project layout

```text
backend/app.py                FastAPI routes, image validation, and inference
backend/requirements.txt      Python dependencies
backend/models/best_model.pt  Trained Ultralytics YOLOv8 model
frontend/src/App.jsx          Scan workflow and findings
frontend/src/Landing.jsx      Navigation and image upload
frontend/src/ScanViewer.jsx   Image preview, annotations, and zoom
frontend/src/useScan.js       Upload and prediction request lifecycle
frontend/src/styles.css       Landing page and shared styles
frontend/src/results.css      Responsive results layout and viewer styles
notebooks/                    Model training notebook
```

## API

`POST /predict/` accepts a multipart upload in the `file` field. Each prediction includes its class, confidence, and a box in center-x, center-y, width, and height order, measured in pixels.

`GET /health` returns `{"status":"ready"}` when the model loads and HTTP 503 if loading fails. [Model status](http://localhost:8000/health) · [API docs](http://localhost:8000/docs)

This project is for research use. Model findings should be interpreted as candidates for review.
