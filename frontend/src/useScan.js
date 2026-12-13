import { useEffect, useRef, useState } from 'react'

const maxBytes = 20 * 1024 * 1024
const initialScan = { status: 'idle', image: null, findings: [], error: '' }

function validateImage(file) {
  if (file.size === 0) return 'This file is empty. Choose another image.'
  if (file.size > maxBytes) return 'Choose an image that is 20 MB or smaller.'
  if (file.type && !file.type.startsWith('image/')) return 'Choose a chest X-ray image file.'
  return ''
}

function isValidFinding(finding) {
  const box = finding?.box
  return Array.isArray(box) && box.length === 4 && box.every(Number.isFinite)
    && box[2] > 0 && box[3] > 0
    && Number.isFinite(finding.confidence) && finding.confidence >= 0 && finding.confidence <= 1
}

async function requestFindings(file, signal) {
  const form = new FormData()
  form.append('file', file)
  const response = await fetch('/predict/', { method: 'POST', body: form, signal })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result?.success) {
    throw new Error(typeof result?.detail === 'string' ? result.detail : 'Analysis failed. Please try again.')
  }
  if (!Array.isArray(result.predictions) || !result.predictions.every(isValidFinding)) {
    throw new Error('The server returned invalid scan results. Please try again.')
  }

  return result.predictions
    .map((prediction, index) => ({ ...prediction, id: index + 1 }))
    .sort((a, b) => b.confidence - a.confidence)
}

export function useScan() {
  const [scan, setScan] = useState(initialScan)
  const request = useRef(null)

  useEffect(() => () => request.current?.abort(), [])

  useEffect(() => {
    if (scan.image) return () => URL.revokeObjectURL(scan.image.url)
  }, [scan.image])

  function reset() {
    request.current?.abort()
    setScan(initialScan)
  }

  async function upload(file) {
    if (!file) return
    request.current?.abort()
    const error = validateImage(file)
    if (error) {
      setScan({ ...initialScan, error })
      return
    }

    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    const image = { url: URL.createObjectURL(file), name: file.name }
    setScan({ ...initialScan, status: 'loading', image })

    try {
      const findings = await requestFindings(file, signal)
      if (!signal.aborted) setScan({ ...initialScan, status: 'complete', image, findings })
    } catch (error) {
      if (!signal.aborted) {
        const message = error instanceof TypeError ? 'The server could not be reached. Please try again.' : error.message
        setScan({ ...initialScan, error: message })
      }
    } finally {
      if (request.current === controller) request.current = null
    }
  }

  return { scan, upload, reset }
}
