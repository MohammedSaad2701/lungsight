import { useLayoutEffect, useRef, useState } from 'react'
import { Crosshair, Image as ImageIcon, Layers, Minus, Plus, ScanLine } from 'lucide-react'

export default function ScanViewer({ image, loading, findings, annotated, onModeChange, selected, onSelect }) {
  const [zoom, setZoom] = useState(100)
  const [dimensions, setDimensions] = useState(null)
  const [imageError, setImageError] = useState(false)
  const viewport = useRef(null)
  const frame = useRef(null)
  const zoomCenter = useRef(null)
  const selectedBox = useRef(null)

  function changeZoom(value) {
    const view = viewport.current.getBoundingClientRect()
    const imageRect = frame.current.getBoundingClientRect()
    zoomCenter.current = {
      x: (view.left + view.width / 2 - imageRect.left) / imageRect.width,
      y: (view.top + view.height / 2 - imageRect.top) / imageRect.height,
    }
    setZoom(value)
  }

  useLayoutEffect(() => {
    if (!zoomCenter.current || !frame.current) return
    const view = viewport.current
    const viewRect = view.getBoundingClientRect()
    const imageRect = frame.current.getBoundingClientRect()
    const { x, y } = zoomCenter.current
    view.scrollLeft += imageRect.left + x * imageRect.width - viewRect.left - view.clientWidth / 2
    view.scrollTop += imageRect.top + y * imageRect.height - viewRect.top - view.clientHeight / 2
    zoomCenter.current = null
  }, [zoom])

  useLayoutEffect(() => {
    if (zoom > 100 && selectedBox.current) {
      selectedBox.current.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [selected, annotated, dimensions, zoom])

  return (
    <section className="card viewer" aria-labelledby="viewer-title">
      <header className="viewer-header">
        <div>
          <h2 id="viewer-title"><ScanLine size={19} /> Image viewer</h2>
          <p title={image.name}>{image.name}</p>
        </div>
        <div className="segmented" role="group" aria-label="Viewer mode">
          <button type="button" aria-pressed={!annotated} disabled={loading} onClick={() => onModeChange(false)}>Original</button>
          <button type="button" aria-pressed={annotated} disabled={loading} onClick={() => onModeChange(true)}>
            <Layers size={15} /> Annotated
          </button>
        </div>
      </header>

      <div className="viewer-stage">
        {imageError ? (
          <div className="image-error" role="status">This image could not be previewed.</div>
        ) : (
          <div className="image-scroll" ref={viewport} tabIndex={zoom > 100 ? 0 : undefined} aria-label="X-ray viewport">
            <div className="image-frame" ref={frame} style={{
              '--image-aspect': dimensions ? dimensions.width / dimensions.height : 1,
              '--zoom': zoom / 100,
            }}>
              <img src={image.url} alt="Chest X-ray under review" draggable="false"
                onLoad={(event) => {
                  const { naturalWidth: width, naturalHeight: height } = event.currentTarget
                  setDimensions({ width, height })
                }}
                onError={() => setImageError(true)}
              />
              {annotated && dimensions && findings.map((finding) => {
                const [x, y, w, h] = finding.box
                const { width, height } = dimensions
                return (
                  <button key={finding.id} type="button" className="annotation"
                    ref={selected === finding.id ? selectedBox : null}
                    aria-label={`Finding ${finding.id}`} aria-pressed={selected === finding.id}
                    onClick={() => onSelect(finding.id)}
                    style={{
                      left: `${(x - w / 2) / width * 100}%`,
                      top: `${(y - h / 2) / height * 100}%`,
                      width: `${w / width * 100}%`,
                      height: `${h / height * 100}%`,
                    }}>
                    <span className={y - h / 2 < height * .08 ? 'label-below' : undefined}>{finding.id}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
        {loading && <div className="viewer-loading"><span className="spinner" /> Analyzing image…</div>}
      </div>

      <footer className="viewer-footer">
        <span className="image-meta"><ImageIcon size={15} /> {dimensions ? `${dimensions.width} × ${dimensions.height} px` : 'Chest X-ray'}</span>
        <div className="zoom-tools" role="group" aria-label="Zoom controls">
          <button type="button" aria-label="Zoom out" title="Zoom out" disabled={zoom === 75 || !dimensions} onClick={() => changeZoom(zoom - 25)}><Minus size={17} /></button>
          <span aria-live="polite">{zoom}%</span>
          <button type="button" aria-label="Zoom in" title="Zoom in" disabled={zoom === 200 || !dimensions} onClick={() => changeZoom(zoom + 25)}><Plus size={17} /></button>
          <button type="button" aria-label="Reset zoom" title="Reset zoom" disabled={zoom === 100 || imageError} onClick={() => setZoom(100)}><Crosshair size={17} /></button>
        </div>
      </footer>
    </section>
  )
}
