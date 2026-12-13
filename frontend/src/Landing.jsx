import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CircleAlert, CloudUpload, Image as ImageIcon, Menu, X } from 'lucide-react'

const guides = {
  'How it works': (
    <ol>
      <li>Choose a chest X-ray or drop it into the upload area. Analysis starts automatically.</li>
      <li>Compare the original image with the annotated view. Each numbered box corresponds to a finding in the list.</li>
      <li>Zoom in to inspect a region or change the minimum confidence to filter the findings.</li>
    </ol>
  ),
  'About the model': (
    <>
      <p>LungSight uses a YOLOv8 model trained on chest X-rays to flag possible pulmonary nodules for research.</p>
      <p>Each score shows how confident the model is in a detection. Box sizes are measured in image pixels.</p>
    </>
  ),
  'Image guidelines': (
    <ul>
      <li>Choose one chest X-ray at a time.</li>
      <li>Use a browser-readable image such as a JPEG, PNG or WebP file.</li>
      <li>The file size limit is 20 MB and the resolution limit is 25 megapixels.</li>
    </ul>
  ),
}

export function Navigation({ onReset }) {
  const dialog = useRef(null)
  const navigation = useRef(null)
  const menuButton = useRef(null)
  const [topic, setTopic] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!menuOpen) return
    function dismissMenu(event) {
      if (!navigation.current.contains(event.target) && !menuButton.current.contains(event.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', dismissMenu)
    document.addEventListener('focusin', dismissMenu)
    return () => {
      document.removeEventListener('pointerdown', dismissMenu)
      document.removeEventListener('focusin', dismissMenu)
    }
  }, [menuOpen])

  function showGuide(name) {
    setTopic(name)
    if (menuOpen) menuButton.current.focus()
    setMenuOpen(false)
    dialog.current.showModal()
  }

  return (
    <header className="masthead" onKeyDown={(event) => {
      if (menuOpen && event.key === 'Escape') {
        setMenuOpen(false)
        menuButton.current.focus()
      }
    }}>
      <button className="wordmark" type="button" onClick={onReset} aria-label="LungSight home">
        lungs<span>i</span>ght
      </button>
      <button type="button" className="menu-toggle" aria-label="Navigation menu" ref={menuButton}
        aria-controls="navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
        {menuOpen ? <X /> : <Menu />}
      </button>
      <nav id="navigation" aria-label="Main navigation" ref={navigation} className={menuOpen ? 'is-open' : ''}>
        <button type="button" onClick={() => showGuide('How it works')}>How it works</button>
        <button type="button" onClick={() => showGuide('About the model')}>About the model</button>
        <button type="button" className="guidelines" onClick={() => showGuide('Image guidelines')}>
          <ImageIcon size={17} /> Image guidelines
        </button>
      </nav>
      <dialog className="guide-dialog" ref={dialog} aria-labelledby="guide-title">
        <header>
          <h2 id="guide-title">{topic}</h2>
          <button type="button" aria-label="Close guide" onClick={() => dialog.current.close()}><X size={20} /></button>
        </header>
        {guides[topic]}
      </dialog>
    </header>
  )
}

export default function Landing({ onUpload, error }) {
  const input = useRef(null)
  const [dragging, setDragging] = useState(false)

  return (
    <main className="landing">
      <h1><span>Chest X-ray</span> analysis for<br /> pulmonary nodules</h1>
      <p className="summary">Upload a chest X-ray to see possible nodules highlighted<br className="wide-break" /> on the image, with a confidence score for each finding.</p>
      <div className="upload">
        <input ref={input} type="file" accept="image/*" hidden aria-label="Choose a chest X-ray"
          onChange={(event) => {
            onUpload(event.target.files[0])
            event.target.value = ''
          }}
        />
        <button type="button" className={`drop-zone${dragging ? ' is-dragging' : ''}`}
          aria-label="Browse image" aria-describedby="upload-help"
          onClick={() => input.current.click()}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            onUpload(event.dataTransfer.files[0])
          }}
        >
          <span className="upload-icon"><CloudUpload size={26} strokeWidth={1.6} /></span>
          <span className="upload-text">
            <strong>{dragging ? 'Drop to analyze' : 'Drag and drop your X-ray'}</strong>
            <span id="upload-help">JPG, PNG or WebP · Up to 20 MB</span>
          </span>
          <span className="browse">Browse image <ArrowRight size={18} strokeWidth={1.8} /></span>
        </button>
        {error && <p className="error-message" role="alert"><CircleAlert size={18} />{error}</p>}
      </div>
    </main>
  )
}
