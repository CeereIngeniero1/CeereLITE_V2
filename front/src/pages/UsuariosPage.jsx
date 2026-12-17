import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchUsers } from '../api/client';

const COLS_STORAGE = 'ceere.usuarios.columns.v1';

const COLUMN_DEFS = [
  { id: 'paciente', label: 'Paciente', locked: true },
  { id: 'documento', label: 'Documento' },
  { id: 'edad', label: 'Edad' },
  { id: 'contacto', label: 'Contacto' },
  { id: 'tipo', label: 'Tipo' },
  { id: 'estado', label: 'Estado' },
];

const DEFAULT_COLS = {
  paciente: true,
  documento: true,
  edad: true,
  contacto: true,
  tipo: true,
  estado: true,
};

function loadColumnPrefs() {
  try {
    const raw = localStorage.getItem(COLS_STORAGE);
    if (!raw) return { ...DEFAULT_COLS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_COLS, ...parsed, paciente: true };
  } catch {
    return { ...DEFAULT_COLS };
  }
}

function initialsFromName(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function avatarHue(seed) {
  const s = String(seed ?? '');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
}

function hasRealPhoto(avatarUrl) {
  const u = String(avatarUrl ?? '').toLowerCase();
  if (!u) return false;
  return !u.includes('avatarpordefecto');
}

function statusTone(status) {
  const s = String(status ?? '')
    .trim()
    .toLowerCase();
  if (!s || s.includes('sin asignar') || s === 'n/a') return 'muted';
  if (s.includes('tratamiento')) return 'ok';
  if (s.includes('diagnóst') || s.includes('diagnost')) return 'info';
  if (s.includes('activo') || s.includes('vigente')) return 'ok';
  if (s.includes('inactivo') || s.includes('cancel')) return 'warn';
  return 'neutral';
}

function formatCount(n) {
  return new Intl.NumberFormat('es-CO').format(n);
}

function buildPageItems(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const items = [];
  const push = (v) => {
    if (items[items.length - 1] !== v) items.push(v);
  };
  push(1);
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) push('…');
  for (let p = start; p <= end; p++) push(p);
  if (end < total - 1) push('…');
  push(total);
  return items;
}

function PatientAvatar({ name, avatar, doc }) {
  const real = hasRealPhoto(avatar);
  const initials = initialsFromName(name);
  const hue = avatarHue(doc || name);
  if (real) {
    return (
      <img
        className="usuarios-avatar-img"
        src={avatar}
        alt=""
        width={40}
        height={40}
        loading="lazy"
      />
    );
  }
  return (
    <span
      className="usuarios-avatar-initials"
      style={{ background: `hsl(${hue} 42% 42%)` }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

/**
 * GET /api/v1/users paginado — campos: id, id2, name, status, age, avatar, email, tipoentidad
 */
export default function UsuariosPage() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [tipoOptions, setTipoOptions] = useState([]);
  const [estadoOptions, setEstadoOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [tipoFilter, setTipoFilter] = useState('');
  const [estadoFilter, setEstadoFilter] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [openMenu, setOpenMenu] = useState(null);
  const [colsOpen, setColsOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState(loadColumnPrefs);
  const colsRef = useRef(null);
  const menuRef = useRef(null);
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setSearchDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(
    async (opts = {}) => {
      const id = ++reqId.current;
      if (!opts.silent) setLoading(true);
      setError('');
      try {
        const data = await fetchUsers({
          q: searchDebounced,
          tipo: tipoFilter,
          estado: estadoFilter,
          page,
          perPage,
        });
        if (id !== reqId.current) return;
        const items = Array.isArray(data?.items)
          ? data.items
          : Array.isArray(data)
            ? data
            : [];
        setRows(items);
        setTotal(Number(data?.total ?? items.length) || 0);
        if (Array.isArray(data?.tipos)) setTipoOptions(data.tipos);
        if (Array.isArray(data?.estados)) setEstadoOptions(data.estados);
      } catch (e) {
        if (id !== reqId.current) return;
        setError(
          e.response?.data?.message ??
            e.response?.data?.error ??
            e.message ??
            'No se pudieron cargar los usuarios',
        );
        setRows([]);
        setTotal(0);
      } finally {
        if (id === reqId.current && !opts.silent) setLoading(false);
      }
    },
    [searchDebounced, tipoFilter, estadoFilter, page, perPage],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    localStorage.setItem(COLS_STORAGE, JSON.stringify(visibleCols));
  }, [visibleCols]);

  useEffect(() => {
    function onDocClick(e) {
      if (colsRef.current && !colsRef.current.contains(e.target)) {
        setColsOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchDebounced, perPage, tipoFilter, estadoFilter]);

  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const pageClamped = Math.min(page, totalPages);
  const rangeStart = total === 0 ? 0 : (pageClamped - 1) * perPage + 1;
  const rangeEnd = Math.min(pageClamped * perPage, total);
  const pageItems = useMemo(
    () => buildPageItems(pageClamped, totalPages),
    [pageClamped, totalPages],
  );

  const activeColCount = useMemo(
    () => COLUMN_DEFS.filter((c) => visibleCols[c.id]).length + 1,
    [visibleCols],
  );

  function goAgenda(row) {
    setOpenMenu(null);
    navigate('/principal/agenda', {
      state: {
        documentoPaciente: row.id,
        nombrePaciente: row.name ?? '',
      },
    });
  }

  function goEvolucion(documentoPaciente) {
    setOpenMenu(null);
    navigate('/principal/evolucion', {
      state: { documentoPaciente },
    });
  }

  function openEdit(row) {
    setOpenMenu(null);
    const doc = String(row.id ?? '').trim();
    if (!doc) return;
    navigate(`/principal/usuarios/editar/${encodeURIComponent(doc)}`);
  }

  function toggleCol(id) {
    if (id === 'paciente') return;
    setVisibleCols((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function docLabel(row) {
    const a = String(row.id2 ?? '').trim();
    const b = String(row.id ?? '').trim();
    if (a && b && a !== b) return a;
    return a || b || '—';
  }

  return (
    <div className="page usuarios-page">
      <header className="usuarios-header">
        <div>
          <p className="page-eyebrow">Directorio / Usuarios</p>
          <h1>
            Pacientes
            {!loading ? (
              <span className="usuarios-title-count">
                {' '}
                | {formatCount(total)} registros
              </span>
            ) : null}
          </h1>
        </div>
        <button
          type="button"
          className="usuarios-register-btn"
          onClick={() => navigate('/principal/usuarios/nuevo')}
        >
          + Registrar paciente
        </button>
      </header>

      {error ? <div className="alert alert-error">{String(error)}</div> : null}

      <div className="usuarios-toolbar">
        <input
          type="search"
          className="usuarios-search"
          placeholder="Buscar por nombre, documento, correo o tipo…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Filtrar usuarios"
        />
        <select
          className="usuarios-filter"
          value={tipoFilter}
          onChange={(e) => setTipoFilter(e.target.value)}
          aria-label="Filtrar por tipo"
        >
          <option value="">Todos los tipos</option>
          {tipoOptions.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          className="usuarios-filter"
          value={estadoFilter}
          onChange={(e) => setEstadoFilter(e.target.value)}
          aria-label="Filtrar por estado"
        >
          <option value="">Todos los estados</option>
          {estadoOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <div className="usuarios-cols" ref={colsRef}>
          <button
            type="button"
            className="usuarios-cols-btn"
            onClick={() => setColsOpen((v) => !v)}
            aria-expanded={colsOpen}
          >
            Columnas
          </button>
          {colsOpen ? (
            <div className="usuarios-cols-menu" role="menu">
              {COLUMN_DEFS.map((c) => (
                <label key={c.id} className="usuarios-cols-item">
                  <input
                    type="checkbox"
                    checked={!!visibleCols[c.id]}
                    disabled={c.locked}
                    onChange={() => toggleCol(c.id)}
                  />
                  {c.label}
                </label>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="table-wrap usuarios-table-wrap">
        <table className="usuarios-table">
          <thead>
            <tr>
              {visibleCols.paciente ? <th>Paciente</th> : null}
              {visibleCols.documento ? <th>Documento</th> : null}
              {visibleCols.edad ? <th>Edad</th> : null}
              {visibleCols.contacto ? <th>Contacto</th> : null}
              {visibleCols.tipo ? <th>Tipo</th> : null}
              {visibleCols.estado ? <th>Estado</th> : null}
              <th className="th-actions">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={activeColCount} className="td-empty">
                  Cargando pacientes…
                </td>
              </tr>
            ) : null}
            {!loading && rows.length === 0 ? (
              <tr>
                <td colSpan={activeColCount} className="td-empty">
                  No hay pacientes para mostrar.
                </td>
              </tr>
            ) : null}
            {!loading &&
              rows.map((r) => {
                const key = `${r.id2}-${r.id}`;
                const tone = statusTone(r.status);
                return (
                  <tr key={key}>
                    {visibleCols.paciente ? (
                      <td>
                        <div className="usuarios-patient-cell">
                          <PatientAvatar
                            name={r.name}
                            avatar={r.avatar}
                            doc={r.id}
                          />
                          <span className="td-strong usuarios-patient-name">
                            {r.name || '—'}
                          </span>
                        </div>
                      </td>
                    ) : null}
                    {visibleCols.documento ? (
                      <td>
                        <span className="td-mono">{docLabel(r)}</span>
                      </td>
                    ) : null}
                    {visibleCols.edad ? (
                      <td>{r.age != null ? r.age : '—'}</td>
                    ) : null}
                    {visibleCols.contacto ? (
                      <td>
                        <div className="usuarios-contacto">
                          {r.email ? (
                            <span className="usuarios-contacto-email">
                              {r.email}
                            </span>
                          ) : (
                            <span className="muted">Sin correo</span>
                          )}
                        </div>
                      </td>
                    ) : null}
                    {visibleCols.tipo ? <td>{r.tipoentidad || '—'}</td> : null}
                    {visibleCols.estado ? (
                      <td>
                        <span
                          className={`usuarios-status usuarios-status--${tone}`}
                        >
                          <span className="usuarios-status-dot" aria-hidden />
                          {r.status || 'Sin asignar'}
                        </span>
                      </td>
                    ) : null}
                    <td className="td-actions">
                      <div
                        className="usuarios-actions"
                        ref={openMenu === key ? menuRef : null}
                      >
                        <button
                          type="button"
                          className="usuarios-icon-btn"
                          title="Agendar"
                          aria-label="Agendar"
                          onClick={() => goAgenda(r)}
                        >
                          <svg
                            className="usuarios-icon-svg"
                            viewBox="0 0 24 24"
                            aria-hidden
                          >
                            <path
                              fill="currentColor"
                              d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1zm12 8H5v10h14V10zM5 8h14V6H5v2z"
                            />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="usuarios-icon-btn"
                          title="Editar"
                          aria-label="Editar"
                          onClick={() => openEdit(r)}
                        >
                          <svg
                            className="usuarios-icon-svg"
                            viewBox="0 0 24 24"
                            aria-hidden
                          >
                            <path
                              fill="currentColor"
                              d="M4 17.25V20h2.75L17.81 8.94l-2.75-2.75L4 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 2.75 2.75 1.83-1.83z"
                            />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="usuarios-icon-btn"
                          title="Más acciones"
                          aria-label="Más acciones"
                          aria-expanded={openMenu === key}
                          onClick={() =>
                            setOpenMenu(openMenu === key ? null : key)
                          }
                        >
                          <svg
                            className="usuarios-icon-svg"
                            viewBox="0 0 24 24"
                            aria-hidden
                          >
                            <circle cx="12" cy="5" r="2" fill="currentColor" />
                            <circle cx="12" cy="12" r="2" fill="currentColor" />
                            <circle cx="12" cy="19" r="2" fill="currentColor" />
                          </svg>
                        </button>
                        {openMenu === key ? (
                          <div className="actions-menu" role="menu">
                            <button
                              type="button"
                              className="actions-menu-item"
                              onClick={() => goEvolucion(r.id)}
                            >
                              Evolucionar
                            </button>
                            <button
                              type="button"
                              className="actions-menu-item"
                              onClick={() => openEdit(r)}
                            >
                              Editar ficha
                            </button>
                            <button
                              type="button"
                              className="actions-menu-item"
                              onClick={() => goAgenda(r)}
                            >
                              Ir a agenda
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      <div className="usuarios-footer">
        <p className="muted usuarios-range">
          {loading
            ? 'Cargando…'
            : `${formatCount(rangeStart)}–${formatCount(rangeEnd)} de ${formatCount(total)} pacientes`}
        </p>
        <div className="usuarios-footer-right">
          <label className="muted usuarios-perpage">
            Filas por página
            <select
              value={perPage}
              onChange={(e) => setPerPage(Number(e.target.value))}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </label>
          <div
            className="usuarios-pager"
            role="navigation"
            aria-label="Paginación"
          >
            <button
              type="button"
              className="usuarios-page-btn"
              disabled={pageClamped <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Página anterior"
            >
              ‹
            </button>
            {pageItems.map((item, idx) =>
              item === '…' ? (
                <span key={`e-${idx}`} className="usuarios-page-ellipsis">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={
                    item === pageClamped
                      ? 'usuarios-page-btn usuarios-page-btn--active'
                      : 'usuarios-page-btn'
                  }
                  onClick={() => setPage(item)}
                  aria-current={item === pageClamped ? 'page' : undefined}
                >
                  {item}
                </button>
              ),
            )}
            <button
              type="button"
              className="usuarios-page-btn"
              disabled={pageClamped >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Página siguiente"
            >
              ›
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
