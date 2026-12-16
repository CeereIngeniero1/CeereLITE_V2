import { CEO_TEETH, COP_TEETH, THIRD_MOLARS } from './domain/teeth'
import { summarize, toothCategory } from './domain/indices'

function list(values) {
  return values.length > 0 ? values.join(', ') : '—'
}

function IndexCard({ title, testId, examinedLabel, buckets, leftOut }) {
  const total = buckets.reduce((sum, bucket) => sum + bucket.values.length, 0)
  return (
    <article className="odg-index-card">
      <h2>{title}</h2>
      <p className="odg-index-total" data-testid={`${testId}-total`}>
        {total}
      </p>
      <p className="odg-examined">{examinedLabel}</p>
      <div className="odg-breakdown">
        {buckets.map((bucket) => (
          <div key={bucket.id} className={`odg-pill odg-pill-${bucket.id}`}>
            <strong data-testid={`${testId}-${bucket.id}`}>{bucket.values.length}</strong>
            <span>{bucket.short}</span>
          </div>
        ))}
      </div>
      <div className="odg-detail" data-testid={`${testId}-detail`}>
        {buckets.map((bucket) => (
          <p key={bucket.id}>
            {bucket.short}: {list(bucket.values)}
          </p>
        ))}
        {leftOut.length > 0 ? (
          <p className="odg-left-out" data-testid={`${testId}-left-out`}>
            No suman: {leftOut.join(', ')}.
          </p>
        ) : null}
      </div>
    </article>
  )
}

function leftOut(teeth, chart) {
  return teeth.filter((fdi) => {
    const tooth = chart[String(fdi)]
    return Boolean(tooth) && toothCategory(tooth) === null
  })
}

export function IndexPanel({ chart }) {
  const cop = summarize(COP_TEETH, chart)
  const ceo = summarize(CEO_TEETH, chart)
  const ignored = THIRD_MOLARS.filter((fdi) => toothCategory(chart[String(fdi)]) !== null)

  return (
    <aside className="odg-panel odg-indices">
      <IndexCard
        title="COP"
        testId="cop"
        examinedLabel="Sobre 28 permanentes, sin terceros molares."
        buckets={[
          { id: 'c', short: 'C', values: cop.carious },
          { id: 'o', short: 'O', values: cop.filled },
          { id: 'p', short: 'P', values: cop.missing },
        ]}
        leftOut={leftOut(COP_TEETH, chart)}
      />
      <IndexCard
        title="ceo"
        testId="ceo"
        examinedLabel="Sobre 20 temporales."
        buckets={[
          { id: 'c', short: 'c', values: ceo.carious },
          { id: 'e', short: 'e', values: ceo.missing },
          { id: 'o', short: 'o', values: ceo.filled },
        ]}
        leftOut={leftOut(CEO_TEETH, chart)}
      />
      <p className="odg-note">Se dibujan los 32 permanentes. 18, 28, 38 y 48 no suman al COP.</p>
      <p className="odg-note" data-testid="cop-ignored">
        {ignored.length > 0
          ? `Marcados y fuera del COP: ${ignored.join(', ')}`
          : 'Ningún tercer molar marcado.'}
      </p>
    </aside>
  )
}
