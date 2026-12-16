import { FindingSwatch } from './FindingSwatch'
import { SURFACE_TOOLS, TOOTH_TOOLS, toolById } from './domain/findings'

function ToolButton({ item, pressed, onSelect }) {
  return (
    <button
      type="button"
      className="odg-tool"
      aria-pressed={pressed}
      onClick={() => onSelect(item.id)}
    >
      <FindingSwatch id={item.id} />
      <span>{item.label}</span>
    </button>
  )
}

export function Toolbar({ tool, onSelect }) {
  const active = toolById(tool)
  return (
    <aside className="odg-panel odg-toolbar">
      <section>
        <h2>Caras</h2>
        {SURFACE_TOOLS.map((item) => (
          <ToolButton key={item.id} item={item} pressed={item.id === tool} onSelect={onSelect} />
        ))}
      </section>
      <section>
        <h2>Diente completo</h2>
        {TOOTH_TOOLS.map((item) => (
          <ToolButton key={item.id} item={item} pressed={item.id === tool} onSelect={onSelect} />
        ))}
      </section>
      <p className="odg-hint">
        {active.hint} El rojo es por hacer o patología; el azul, buen estado o ya realizado.
      </p>
    </aside>
  )
}
