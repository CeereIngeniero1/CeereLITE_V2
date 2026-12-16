import { Tooth } from './Tooth'
import { toolById } from './domain/findings'
import {
  LOWER_DECIDUOUS_LEFT,
  LOWER_DECIDUOUS_RIGHT,
  LOWER_PERMANENT_LEFT,
  LOWER_PERMANENT_RIGHT,
  UPPER_DECIDUOUS_LEFT,
  UPPER_DECIDUOUS_RIGHT,
  UPPER_PERMANENT_LEFT,
  UPPER_PERMANENT_RIGHT,
} from './domain/teeth'

function Arch({ label, patientRight, patientLeft, chart, tool, onSurface, onTooth }) {
  return (
    <section className="odg-arch-block" aria-label={label}>
      <p className="odg-row-label">{label}</p>
      <div className="odg-arch">
        <div className="odg-side odg-patient-right">
          {patientRight.map((fdi) => (
            <Tooth
              key={fdi}
              fdi={fdi}
              record={chart[String(fdi)]}
              tool={tool}
              onSurface={onSurface}
              onTooth={onTooth}
            />
          ))}
        </div>
        <div className="odg-midline" aria-hidden="true" />
        <div className="odg-side odg-patient-left">
          {patientLeft.map((fdi) => (
            <Tooth
              key={fdi}
              fdi={fdi}
              record={chart[String(fdi)]}
              tool={tool}
              onSurface={onSurface}
              onTooth={onTooth}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

export function Odontogram({ chartRef, chart, tool, ownerLabel, onSurface, onTooth }) {
  const active = toolById(tool)
  return (
    <section
      ref={chartRef}
      className={`odg-chart${active.scope === 'tooth' ? ' odg-tooth-tool' : ''}`}
    >
      <p className="odg-chart-owner">Odontograma de {ownerLabel}</p>
      <div className="odg-orientation">
        <span>Derecha del paciente</span>
        <span>Izquierda del paciente</span>
      </div>
      <div className="odg-chart-scroll">
        <Arch
          label="Permanentes superiores"
          patientRight={UPPER_PERMANENT_RIGHT}
          patientLeft={UPPER_PERMANENT_LEFT}
          chart={chart}
          tool={tool}
          onSurface={onSurface}
          onTooth={onTooth}
        />
        <Arch
          label="Temporales superiores"
          patientRight={UPPER_DECIDUOUS_RIGHT}
          patientLeft={UPPER_DECIDUOUS_LEFT}
          chart={chart}
          tool={tool}
          onSurface={onSurface}
          onTooth={onTooth}
        />
        <Arch
          label="Temporales inferiores"
          patientRight={LOWER_DECIDUOUS_RIGHT}
          patientLeft={LOWER_DECIDUOUS_LEFT}
          chart={chart}
          tool={tool}
          onSurface={onSurface}
          onTooth={onTooth}
        />
        <Arch
          label="Permanentes inferiores"
          patientRight={LOWER_PERMANENT_RIGHT}
          patientLeft={LOWER_PERMANENT_LEFT}
          chart={chart}
          tool={tool}
          onSurface={onSurface}
          onTooth={onTooth}
        />
      </div>
    </section>
  )
}
