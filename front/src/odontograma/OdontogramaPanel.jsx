import { useEffect, useRef, useState } from 'react'
import {
  fetchOdontogramaEstado,
  fetchOdontogramaHistorial,
  fetchOdontogramaImagen,
  messageFromAxiosError,
  saveOdontograma,
} from '../api/client'
import { useAlerts } from '../alerts/AlertContext'
import { applyTool } from './domain/chart'
import { sanitizeChart } from './domain/sanitize'
import { IndexPanel } from './IndexPanel'
import { Odontogram } from './Odontogram'
import { rasterizeOdontogram } from './rasterize'
import { Toolbar } from './Toolbar'
import './odontograma.css'

function formatFecha(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Sin fecha'
  return date.toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' })
}

export function OdontogramaPanel({
  documentoPaciente,
  documentoEmpresa,
  pacienteNombre,
}) {
  const { notifyOk, notifyError } = useAlerts()
  const chartRef = useRef(null)
  const previewUrl = useRef('')
  const [tool, setTool] = useState('caries')
  const [chart, setChart] = useState({})
  const [historial, setHistorial] = useState([])
  const [tieneJson, setTieneJson] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    return () => {
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
    }
  }, [])

  useEffect(() => {
    const documento = String(documentoPaciente ?? '').trim()
    if (!documento) return undefined
    let cancel = false
    setLoading(true)
    setError('')
    setPreview(null)
    if (previewUrl.current) {
      URL.revokeObjectURL(previewUrl.current)
      previewUrl.current = ''
    }
    ;(async () => {
      try {
        const [estado, items] = await Promise.all([
          fetchOdontogramaEstado(documento),
          fetchOdontogramaHistorial(documento),
        ])
        if (cancel) return
        setChart(sanitizeChart(estado?.chart))
        setTieneJson(estado?.tieneJson !== false || !estado?.archivo)
        setHistorial(Array.isArray(items) ? items : [])
      } catch (err) {
        if (cancel) return
        setChart({})
        setHistorial([])
        setError(messageFromAxiosError(err, 'No se pudo cargar el odontograma'))
      } finally {
        if (!cancel) setLoading(false)
      }
    })()
    return () => {
      cancel = true
    }
  }, [documentoPaciente])

  function apply(fdi, target) {
    if (loading || saving) return
    setChart((prev) => applyTool(prev, fdi, target, tool))
  }

  function closePreview() {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
    previewUrl.current = ''
    setPreview(null)
  }

  async function openHistorial(item) {
    const documento = String(documentoPaciente ?? '').trim()
    setError('')
    try {
      const blob = await fetchOdontogramaImagen(documento, item.id)
      const url = URL.createObjectURL(blob)
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
      previewUrl.current = url
      setPreview({ ...item, url })
    } catch (err) {
      const msg = messageFromAxiosError(err, 'No se pudo abrir la foto')
      setError(msg)
      notifyError(msg)
    }
  }

  async function guardar() {
    const documento = String(documentoPaciente ?? '').trim()
    if (!documento || saving || loading) return
    setSaving(true)
    setError('')
    try {
      const blob = await rasterizeOdontogram(chartRef.current)
      const body = new FormData()
      body.append('file', blob, 'odontograma.jpg')
      body.append('chart', JSON.stringify({ chart }))
      body.append('documentoEmpresa', String(documentoEmpresa ?? ''))
      await saveOdontograma(documento, body)
      const [estado, items] = await Promise.all([
        fetchOdontogramaEstado(documento),
        fetchOdontogramaHistorial(documento),
      ])
      setChart(sanitizeChart(estado?.chart))
      setTieneJson(true)
      setHistorial(Array.isArray(items) ? items : [])
      notifyOk('Odontograma guardado.')
    } catch (err) {
      const msg = messageFromAxiosError(err, 'No se pudo guardar el odontograma')
      setError(msg)
      notifyError(msg)
    } finally {
      setSaving(false)
    }
  }

  if (!String(documentoPaciente ?? '').trim()) return null

  const owner =
    String(pacienteNombre ?? '').trim() &&
    String(pacienteNombre).trim() !== String(documentoPaciente).trim()
      ? `${String(pacienteNombre).trim()} · ${documentoPaciente}`
      : String(documentoPaciente)

  return (
    <div className="odg">
      {error ? <div className="alert alert-error">{error}</div> : null}
      {loading ? <p className="odg-status">Cargando odontograma…</p> : null}
      {!loading && historial.length > 0 && !tieneJson ? (
        <p className="odg-status">
          Hay fotos anteriores, pero no un dibujo editable. El odontograma abre en blanco
          y las fotos se consultan en el historial.
        </p>
      ) : null}
      <div className="odg-layout">
        <div className="odg-topbar">
          <aside
            className="odg-history"
            title="El dibujo es el último estado editable. Las fotos anteriores solo se consultan."
          >
            <h2>Historial</h2>
            {!loading && historial.length === 0 ? (
              <p className="odg-note">Todavía no hay odontogramas guardados.</p>
            ) : (
              <ul className="odg-history-list">
                {historial.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="odg-hist"
                      onClick={() => void openHistorial(item)}
                    >
                      {formatFecha(item.fecha)}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
          <button
            type="button"
            className="odg-save"
            disabled={loading || saving}
            onClick={() => void guardar()}
          >
            {saving ? 'Guardando…' : 'Guardar odontograma'}
          </button>
        </div>
        <div className="odg-main">
          <Odontogram
            chartRef={chartRef}
            chart={chart}
            tool={tool}
            ownerLabel={owner}
            onSurface={(fdi, surface) => apply(fdi, { kind: 'surface', surface })}
            onTooth={(fdi) => apply(fdi, { kind: 'tooth' })}
          />
          <div className="odg-below">
            <Toolbar tool={tool} onSelect={setTool} />
            <IndexPanel chart={chart} />
          </div>
        </div>
      </div>
      {preview ? (
        <div className="odg-preview-layer" role="presentation" onClick={closePreview}>
          <figure
            className="odg-preview"
            role="dialog"
            aria-label={`Consulta del ${formatFecha(preview.fecha)}`}
            onClick={(event) => event.stopPropagation()}
          >
            <figcaption>Consulta del {formatFecha(preview.fecha)}. Solo lectura.</figcaption>
            <img src={preview.url} alt={`Odontograma del ${formatFecha(preview.fecha)}`} />
            <button type="button" className="odg-hist" onClick={closePreview}>
              Cerrar consulta
            </button>
          </figure>
        </div>
      ) : null}
    </div>
  )
}
