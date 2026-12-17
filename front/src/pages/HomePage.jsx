import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useCompany } from '../auth/CompanyContext';
import {
  fetchAgendaCitas,
  fetchAgendaEspacios,
  fetchAgendaProfesionales,
} from '../api/client';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function todayYmd(base = new Date()) {
  return `${base.getFullYear()}-${pad2(base.getMonth() + 1)}-${pad2(base.getDate())}`;
}

function addDaysYmd(ymd, days) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return todayYmd(dt);
}

function formatDiaLabel(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('es-CO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function horaCorta(h) {
  const s = String(h ?? '').trim();
  if (!s) return '—';
  return s.slice(0, 5);
}

function normDoc(d) {
  return String(d ?? '').trim();
}

function BarChart({ items, emptyLabel }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) {
    return <p className="muted dash-empty">{emptyLabel}</p>;
  }
  return (
    <ul className="dash-bars">
      {items.map((item) => (
        <li key={item.id} className="dash-bar-row">
          <span className="dash-bar-label" title={item.label}>
            {item.label}
          </span>
          <div className="dash-bar-track">
            <div
              className="dash-bar-fill"
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </div>
          <span className="dash-bar-value">{item.value}</span>
        </li>
      ))}
    </ul>
  );
}

function StatCard({ label, value, hint }) {
  return (
    <div className="dash-stat">
      <p className="dash-stat-label">{label}</p>
      <p className="dash-stat-value">{value}</p>
      {hint ? <p className="muted dash-stat-hint">{hint}</p> : null}
    </div>
  );
}

function CitaRow({ cita, showProfesional }) {
  return (
    <li className="dash-cita">
      <div className="dash-cita-time">
        <strong>{horaCorta(cita.hora)}</strong>
        {cita.horaFin ? (
          <span className="muted">– {horaCorta(cita.horaFin)}</span>
        ) : null}
      </div>
      <div className="dash-cita-body">
        <p className="dash-cita-name">{cita.nombrePaciente || 'Paciente'}</p>
        <p className="muted dash-cita-meta">
          {cita.tipoCompromiso || 'Cita'}
          {cita.estado ? ` · ${cita.estado}` : ''}
          {showProfesional && cita.nombreProfesional
            ? ` · ${cita.nombreProfesional}`
            : ''}
        </p>
      </div>
    </li>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { documentoEmpresa, nombreComercialEmpresa, ready } = useCompany();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profesionales, setProfesionales] = useState([]);
  const [citasByDay, setCitasByDay] = useState({});
  const [espaciosHoy, setEspaciosHoy] = useState([]);

  const hoy = useMemo(() => todayYmd(), []);
  const dias = useMemo(
    () => [hoy, addDaysYmd(hoy, 1), addDaysYmd(hoy, 2)],
    [hoy],
  );

  const miDocumento = normDoc(user?.documentoEntidad);
  const soyProfesional = useMemo(
    () =>
      profesionales.some(
        (p) => normDoc(p.documentoProfesional) === miDocumento,
      ),
    [profesionales, miDocumento],
  );

  const miNombreProfesional = useMemo(() => {
    const hit = profesionales.find(
      (p) => normDoc(p.documentoProfesional) === miDocumento,
    );
    return hit?.nombreProfesional || user?.nombreUsuario || 'Profesional';
  }, [profesionales, miDocumento, user?.nombreUsuario]);

  useEffect(() => {
    if (!ready) return undefined;
    if (!documentoEmpresa) {
      setLoading(false);
      setError('');
      setProfesionales([]);
      setCitasByDay({});
      setEspaciosHoy([]);
      return undefined;
    }

    let cancel = false;
    setLoading(true);
    setError('');
    (async () => {
      try {
        const [profs, espacios, ...diasCitas] = await Promise.all([
          fetchAgendaProfesionales(),
          fetchAgendaEspacios(hoy, documentoEmpresa),
          ...dias.map((f) => fetchAgendaCitas(f, documentoEmpresa)),
        ]);
        if (cancel) return;
        setProfesionales(Array.isArray(profs) ? profs : []);
        setEspaciosHoy(
          Array.isArray(espacios?.primarias) ? espacios.primarias : [],
        );
        const map = {};
        dias.forEach((f, idx) => {
          const data = diasCitas[idx];
          map[f] = Array.isArray(data?.citas) ? data.citas : [];
        });
        setCitasByDay(map);
      } catch (e) {
        if (!cancel) {
          setError(
            e.response?.data?.message ??
              e.message ??
              'No se pudo cargar el tablero',
          );
        }
      } finally {
        if (!cancel) setLoading(false);
      }
    })();

    return () => {
      cancel = true;
    };
  }, [ready, documentoEmpresa, hoy, dias]);

  const todasCitas = useMemo(
    () => dias.flatMap((f) => (citasByDay[f] ?? []).map((c) => ({ ...c, _fecha: f }))),
    [dias, citasByDay],
  );

  const citasHoy = citasByDay[hoy] ?? [];

  const citasProfesional = useMemo(() => {
    if (!soyProfesional) return [];
    return todasCitas.filter(
      (c) => normDoc(c.documentoProfesional) === miDocumento,
    );
  }, [todasCitas, soyProfesional, miDocumento]);

  const citasHoyProf = useMemo(
    () => citasProfesional.filter((c) => c._fecha === hoy),
    [citasProfesional, hoy],
  );

  const proximasProf = useMemo(() => {
    const now = new Date();
    const hhmm = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    return citasProfesional
      .filter((c) => {
        if (c._fecha > hoy) return true;
        if (c._fecha < hoy) return false;
        return horaCorta(c.hora) >= hhmm;
      })
      .slice(0, 8);
  }, [citasProfesional, hoy]);

  const proximasClinica = useMemo(() => {
    const now = new Date();
    const hhmm = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    return todasCitas
      .filter((c) => {
        if (c._fecha > hoy) return true;
        if (c._fecha < hoy) return false;
        return horaCorta(c.hora) >= hhmm;
      })
      .slice(0, 10);
  }, [todasCitas, hoy]);

  const espaciosProf = useMemo(() => {
    if (!soyProfesional) return [];
    return espaciosHoy.filter((p) => normDoc(p.documento) === miDocumento);
  }, [espaciosHoy, soyProfesional, miDocumento]);

  const citasPorProfesional = useMemo(() => {
    const map = new Map();
    for (const c of citasHoy) {
      const doc = normDoc(c.documentoProfesional) || 'sin-doc';
      const nombre = c.nombreProfesional || doc;
      const prev = map.get(doc) || { id: doc, label: nombre, value: 0 };
      prev.value += 1;
      map.set(doc, prev);
    }
    return [...map.values()].sort((a, b) => b.value - a.value);
  }, [citasHoy]);

  const citasPorDia = useMemo(
    () =>
      dias.map((f) => ({
        id: f,
        label: formatDiaLabel(f),
        value: (citasByDay[f] ?? []).length,
      })),
    [dias, citasByDay],
  );

  const horariosPorProfesional = useMemo(() => {
    const byDoc = new Map();
    for (const p of espaciosHoy) {
      const doc = normDoc(p.documento);
      if (!doc) continue;
      const list = byDoc.get(doc) ?? {
        documento: doc,
        nombre: p.nombre || doc,
        ventanas: [],
      };
      list.ventanas.push({
        inicio: horaCorta(p.horaInicio),
        fin: horaCorta(p.horaFin),
      });
      byDoc.set(doc, list);
    }
    return [...byDoc.values()].sort((a, b) =>
      a.nombre.localeCompare(b.nombre, 'es'),
    );
  }, [espaciosHoy]);

  const profesionalesConAgendaHoy = horariosPorProfesional.length;
  const totalCitasHoy = citasHoy.length;
  const totalEspaciosHoy = espaciosHoy.length;

  return (
    <div className="page home-dashboard">
      <header className="dash-header">
        <div>
          <p className="page-eyebrow">Resumen</p>
          <h1>Inicio</h1>
          <p className="muted">
            {user?.nombreUsuario}
            {nombreComercialEmpresa ? ` · ${nombreComercialEmpresa}` : ''}
            {soyProfesional ? ' · Vista profesional' : ' · Vista clínica'}
          </p>
        </div>
        <div className="dash-header-actions">
          <button
            type="button"
            className="btn-outline"
            onClick={() => navigate('/principal/agenda')}
          >
            Ir a agenda
          </button>
          <Link to="/principal/usuarios" className="btn-outline">
            Usuarios
          </Link>
        </div>
      </header>

      {!documentoEmpresa && ready ? (
        <div className="alert alert-error">
          Selecciona una empresa activa para ver el tablero de citas.
        </div>
      ) : null}

      {error ? <div className="alert alert-error">{String(error)}</div> : null}

      {loading ? <p className="muted">Cargando tablero…</p> : null}

      {!loading && documentoEmpresa && soyProfesional ? (
        <>
          <section className="dash-stats">
            <StatCard
              label="Mis citas hoy"
              value={citasHoyProf.length}
              hint={formatDiaLabel(hoy)}
            />
            <StatCard
              label="Próximas (3 días)"
              value={proximasProf.length}
              hint={miNombreProfesional}
            />
            <StatCard
              label="Horarios hoy"
              value={espaciosProf.length}
              hint={
                espaciosProf.length
                  ? 'Espacios programados'
                  : 'Sin disponibilidad cargada'
              }
            />
          </section>

          <div className="dash-grid">
            <section className="card dash-card">
              <div className="dash-card-head">
                <h2>Mis próximas citas</h2>
                <button
                  type="button"
                  className="btn-outline dash-link-btn"
                  onClick={() => navigate('/principal/agenda')}
                >
                  Ver agenda
                </button>
              </div>
              {proximasProf.length === 0 ? (
                <p className="muted dash-empty">
                  No tienes citas próximas en los próximos días.
                </p>
              ) : (
                <ul className="dash-citas">
                  {proximasProf.map((c) => (
                    <CitaRow
                      key={`${c.idCita}-${c._fecha}`}
                      cita={{
                        ...c,
                        tipoCompromiso: `${formatDiaLabel(c._fecha)} · ${c.tipoCompromiso || 'Cita'}`,
                      }}
                      showProfesional={false}
                    />
                  ))}
                </ul>
              )}
            </section>

            <section className="card dash-card">
              <h2>Mi disponibilidad hoy</h2>
              {espaciosProf.length === 0 ? (
                <p className="muted dash-empty">
                  No hay horarios primarios cargados para ti hoy.
                </p>
              ) : (
                <ul className="dash-slots">
                  {espaciosProf.map((p, idx) => (
                    <li key={`${p.documento}-${idx}`} className="dash-slot">
                      <span className="dash-slot-time">
                        {horaCorta(p.horaInicio)} – {horaCorta(p.horaFin)}
                      </span>
                      <span className="muted">
                        {(p.secundarias ?? []).length
                          ? `${p.secundarias.length} bloque(s)`
                          : 'Disponible'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="muted dash-footnote">
                Basado en espacios de agenda del día.
              </p>
            </section>

            <section className="card dash-card dash-card--wide">
              <h2>Mis citas por día</h2>
              <BarChart
                items={dias.map((f) => ({
                  id: f,
                  label: formatDiaLabel(f),
                  value: (citasByDay[f] ?? []).filter(
                    (c) => normDoc(c.documentoProfesional) === miDocumento,
                  ).length,
                }))}
                emptyLabel="Sin citas en el rango"
              />
            </section>
          </div>
        </>
      ) : null}

      {!loading && documentoEmpresa && !soyProfesional ? (
        <>
          <section className="dash-stats">
            <StatCard
              label="Citas hoy"
              value={totalCitasHoy}
              hint={formatDiaLabel(hoy)}
            />
            <StatCard
              label="Profesionales con horario"
              value={profesionalesConAgendaHoy}
              hint={`de ${profesionales.length} en catálogo`}
            />
            <StatCard
              label="Bloques de agenda hoy"
              value={totalEspaciosHoy}
              hint="Espacios primarios"
            />
            <StatCard
              label="Próximas citas"
              value={proximasClinica.length}
              hint="Hoy y siguientes 2 días"
            />
          </section>

          <div className="dash-grid">
            <section className="card dash-card">
              <div className="dash-card-head">
                <h2>Citas por profesional (hoy)</h2>
              </div>
              <BarChart
                items={citasPorProfesional}
                emptyLabel="No hay citas hoy para graficar."
              />
            </section>

            <section className="card dash-card">
              <h2>Citas próximos días</h2>
              <BarChart
                items={citasPorDia}
                emptyLabel="Sin citas en el rango."
              />
            </section>

            <section className="card dash-card">
              <div className="dash-card-head">
                <h2>Próximas citas de la clínica</h2>
                <button
                  type="button"
                  className="btn-outline dash-link-btn"
                  onClick={() => navigate('/principal/agenda')}
                >
                  Abrir agenda
                </button>
              </div>
              {proximasClinica.length === 0 ? (
                <p className="muted dash-empty">No hay citas próximas.</p>
              ) : (
                <ul className="dash-citas">
                  {proximasClinica.map((c) => (
                    <CitaRow
                      key={`${c.idCita}-${c._fecha}`}
                      cita={{
                        ...c,
                        tipoCompromiso: `${formatDiaLabel(c._fecha)} · ${c.tipoCompromiso || 'Cita'}`,
                      }}
                      showProfesional
                    />
                  ))}
                </ul>
              )}
            </section>

            <section className="card dash-card">
              <h2>Horarios disponibles por profesional</h2>
              {horariosPorProfesional.length === 0 ? (
                <p className="muted dash-empty">
                  No hay espacios programados hoy.
                </p>
              ) : (
                <ul className="dash-prof-slots">
                  {horariosPorProfesional.map((p) => (
                    <li key={p.documento} className="dash-prof-slot">
                      <p className="dash-prof-name">{p.nombre}</p>
                      <div className="dash-chip-row">
                        {p.ventanas.map((v, i) => (
                          <span
                            key={`${p.documento}-${i}`}
                            className="dash-chip"
                          >
                            {v.inicio} – {v.fin}
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card dash-card dash-card--wide">
              <h2>Profesionales</h2>
              {profesionales.length === 0 ? (
                <p className="muted dash-empty">Sin profesionales en catálogo.</p>
              ) : (
                <ul className="dash-prof-list">
                  {profesionales.slice(0, 12).map((p) => {
                    const citas = citasHoy.filter(
                      (c) =>
                        normDoc(c.documentoProfesional) ===
                        normDoc(p.documentoProfesional),
                    ).length;
                    const tieneHorario = horariosPorProfesional.some(
                      (h) =>
                        h.documento === normDoc(p.documentoProfesional),
                    );
                    return (
                      <li
                        key={p.documentoProfesional}
                        className="dash-prof-item"
                      >
                        <span className="dash-prof-item-name">
                          {p.nombreProfesional}
                        </span>
                        <span className="muted">
                          {citas} cita{citas === 1 ? '' : 's'} hoy
                          {tieneHorario ? ' · con horario' : ''}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
