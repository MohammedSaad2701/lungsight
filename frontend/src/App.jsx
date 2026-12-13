import { useLayoutEffect, useRef, useState } from 'react'
import { Activity, ChevronLeft, ChevronRight, Focus, RotateCcw, X } from 'lucide-react'
import Landing, { Navigation } from './Landing.jsx'
import ScanViewer from './ScanViewer.jsx'
import { useScan } from './useScan.js'

const formatConfidence = (confidence) => `${(confidence * 100).toFixed(1)}%`

function FindingsCard({ findings, visibleFindings, threshold, onThreshold, selected, onSelect }) {
  const list = useRef(null)
  const [pageSize, setPageSize] = useState(1)
  const [anchor, setAnchor] = useState(0)
  const count = visibleFindings.length
  const pageCount = Math.ceil(count / pageSize)
  const page = Math.floor(anchor / pageSize)
  const start = page * pageSize
  const selectedIndex = visibleFindings.findIndex((finding) => finding.id === selected)
  const average = count
    ? visibleFindings.reduce((sum, finding) => sum + finding.confidence, 0) / count
    : null

  // Fit whole rows in the space left below the confidence control.
  useLayoutEffect(() => {
    const element = list.current
    if (!element) return
    const row = element.firstElementChild
    function fitRows() {
      setPageSize(Math.max(1, Math.floor(element.clientHeight / row.offsetHeight)))
    }
    fitRows()
    const observer = new ResizeObserver(fitRows)
    observer.observe(element)
    observer.observe(row)
    return () => observer.disconnect()
  }, [count, start])

  useLayoutEffect(() => {
    if (selectedIndex >= 0) setAnchor(selectedIndex)
  }, [selectedIndex])

  return (
    <section className="card findings-card" aria-labelledby="findings-title">
      <header className="findings-heading">
        <h2 id="findings-title"><Activity size={19} /> Findings</h2>
        {pageCount > 1 && (
          <div className="page-controls" role="group" aria-label="Finding pages">
            <button type="button" aria-label="Previous findings" disabled={page === 0}
              onClick={() => setAnchor(start - pageSize)}><ChevronLeft size={16} /></button>
            <span aria-live="polite">{page + 1} / {pageCount}</span>
            <button type="button" aria-label="Next findings" disabled={page === pageCount - 1}
              onClick={() => setAnchor(start + pageSize)}><ChevronRight size={16} /></button>
          </div>
        )}
      </header>
      <div className="metrics" aria-live="polite">
        <div><span>Visible detections</span><strong>{visibleFindings.length}</strong></div>
        <div><span>Mean confidence</span><strong>{average === null ? '—' : formatConfidence(average)}</strong></div>
      </div>
      {findings.length > 0 && (
        <div className="filter">
          <label htmlFor="confidence">Minimum confidence <output htmlFor="confidence">{threshold}%</output></label>
          <input id="confidence" type="range" min="0" max="100" value={threshold}
            aria-valuetext={`${threshold} percent`}
            onChange={(event) => {
              setAnchor(0)
              onThreshold(Number(event.target.value))
            }}
          />
        </div>
      )}
      {visibleFindings.length > 0 ? (
        <ul ref={list} className="findings-list" aria-label="Detected regions" style={{ '--count': count }}>
          {visibleFindings.slice(start, start + pageSize).map((finding) => (
            <li key={finding.id}>
              <button type="button" aria-pressed={selected === finding.id} onClick={() => onSelect(finding.id)}>
                <span className="finding-index">{finding.id}</span>
                <span className="finding-detail">
                  <strong>Nodule candidate</strong>
                  <span>{Math.round(finding.box[2])} × {Math.round(finding.box[3])} px</span>
                </span>
                <strong className="finding-score">{formatConfidence(finding.confidence)}</strong>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="findings-empty" role="status">
          <Focus size={20} />
          <p>{findings.length ? 'No candidates meet this threshold.'
            : 'The model found no nodule candidates.'}</p>
        </div>
      )}
    </section>
  )
}

function ScanResults({ scan, loading, onReset }) {
  const [threshold, setThreshold] = useState(0)
  const [selected, setSelected] = useState(null)
  const [annotated, setAnnotated] = useState(true)
  const visibleFindings = scan.findings.filter((finding) => finding.confidence * 100 >= threshold)
  const ActionIcon = loading ? X : RotateCcw

  function selectFinding(id) {
    setAnnotated(true)
    setSelected((current) => current === id && annotated ? null : id)
  }

  return (
    <main className="results">
      <div className="results-heading">
        <h1 aria-live="polite">{loading ? 'Analyzing X-ray…' : 'Scan results'}</h1>
        <button type="button" className="new-scan" onClick={onReset}>
          <ActionIcon size={17} aria-hidden="true" />
          {loading ? 'Cancel' : 'New scan'}
        </button>
      </div>
      <div className="workspace">
        <ScanViewer image={scan.image} loading={loading} findings={visibleFindings}
          annotated={annotated && !loading} onModeChange={setAnnotated}
          selected={selected} onSelect={selectFinding}
        />
        {!loading && (
          <FindingsCard findings={scan.findings} visibleFindings={visibleFindings}
            threshold={threshold} onThreshold={(value) => {
              setThreshold(value)
              setSelected(null)
            }}
            selected={selected} onSelect={selectFinding}
          />
        )}
      </div>
    </main>
  )
}

export default function App() {
  const { scan, upload, reset } = useScan()
  const loading = scan.status === 'loading'

  return (
    <div className="page">
      <Navigation onReset={reset} />
      {scan.image
        ? <ScanResults scan={scan} loading={loading} onReset={reset} />
        : <Landing onUpload={upload} error={scan.error} />}
      <footer className="research-note">For research use only</footer>
    </div>
  )
}
