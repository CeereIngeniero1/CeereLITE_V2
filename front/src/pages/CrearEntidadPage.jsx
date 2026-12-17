import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  createEntidad,
  fetchEntidad,
  fetchPacienteCatalog,
  fetchParentescoCatalog,
  updateEntidad,
  uploadPacienteFoto,
} from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useCompany } from '../auth/CompanyContext';
import { useAlerts } from '../alerts/AlertContext';

const SECTIONS = [
  { id: 'general', label: 'Información general' },
  { id: 'complementaria', label: 'Datos complementarios' },
  { id: 'direccion', label: 'Dirección personal' },
  { id: 'laboral', label: 'Información laboral' },
  { id: 'academica', label: 'Formación académica' },
  { id: 'remite', label: 'Medio de remisión' },
  { id: 'familiar', label: 'Grupo familiar' },
  { id: 'eps', label: 'EPS' },
  { id: 'prepago', label: 'Medicina prepagada' },
];

const OBS_MAX = 500;

const EMPTY = {
  documento: '',
  idTipoDocumento: '',
  primerApellido: '',
  segundoApellido: '',
  primerNombre: '',
  segundoNombre: '',
  observaciones: '',
  noContrato: '',
  registroMedico: '',
  fechaNacimiento: '',
  edad: '',
  idSexo: '',
  idEstadoCivil: '',
  idZonaResidencia: '',
  acompanante: '',
  telAcompanante: '',
  documentoResponsable: '',
  idParentescoResponsable: '',
  idEtnia: '',
  idIdentidadGenero: '',
  talla: '',
  peso: '',
  idDiscapacidad: '',
  comunidadEtnica: '',
  alergias: '',
  alergeno: '',
  idPaisNacionalidad: '',
  idPaisResidencia: '',
  idMunicipioResidencia: '',
  direccion: '',
  telefono1: '',
  telefono2: '',
  telefonoCelular: '',
  email: '',
  idCiudadDireccion: '',
  laboralDireccion: '',
  laboralTelefono: '',
  laboralFax: '',
  laboralEmail: '',
  laboralCodigoPostal: '',
  laboralIdCiudad: '',
  academicaDireccion: '',
  academicaTelefono: '',
  academicaFax: '',
  academicaEmail: '',
  academicaCodigoPostal: '',
  academicaIdCiudad: '',
  remiteNombre: '',
  remiteDireccion: '',
  remiteTelefono: '',
  remiteEmail: '',
  remiteIdCiudad: '',
  remiteIdOcupacion: '',
  familiarDocumento: '',
  familiarIdTipoDocumento: '',
  familiarPrimerApellido: '',
  familiarSegundoApellido: '',
  familiarPrimerNombre: '',
  familiarSegundoNombre: '',
  familiarTelefono: '',
  familiarEmail: '',
  familiarIdParentesco: '',
  familiarObservaciones: '',
  epsDocumento: '',
  epsIdTipoDocumento: '',
  epsNombres: '',
  epsTelefono: '',
  epsDireccion: '',
  epsEmail: '',
  epsIdCiudad: '',
  prepagoDocumento: '',
  prepagoIdTipoDocumento: '',
  prepagoNombres: '',
  prepagoTelefono: '',
  prepagoDireccion: '',
  prepagoEmail: '',
  prepagoEmpresa: '',
  prepagoIdCiudad: '',
};

function calcEdad(fechaStr) {
  if (!fechaStr) return '';
  const fecha = new Date(fechaStr);
  if (Number.isNaN(fecha.getTime())) return '';
  const hoy = new Date();
  let edad = hoy.getFullYear() - fecha.getFullYear();
  const m = hoy.getMonth() - fecha.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < fecha.getDate())) edad--;
  return String(edad < 0 ? 0 : edad);
}

function Field({ label, required, hint, children, className = '' }) {
  return (
    <label className={`np-field ${className}`.trim()}>
      <span className="np-field-label">
        {label}
        {required ? <span className="hc-required"> *</span> : null}
      </span>
      {children}
      {hint ? <span className="np-field-hint">{hint}</span> : null}
    </label>
  );
}

function TextInput({
  label,
  required,
  value,
  onChange,
  type = 'text',
  readOnly,
  disabled,
  placeholder,
  maxLength,
  className,
}) {
  return (
    <Field label={label} required={required} className={className}>
      <input
        className="hc-input"
        type={type}
        value={value}
        readOnly={readOnly}
        disabled={disabled}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

function SelectInput({ label, required, value, onChange, options, placeholder }) {
  return (
    <Field label={label} required={required}>
      <select
        className="hc-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{placeholder || 'Seleccione…'}</option>
        {options.map((o) => (
          <option key={o.id} value={String(o.id)}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function SectionBlock({ title, children }) {
  return (
    <section className="np-block">
      <h3 className="np-block-title">{title}</h3>
      <div className="np-grid">{children}</div>
    </section>
  );
}

function toIntOrOmit(v) {
  if (v === '' || v == null) return undefined;
  const n = Number(v);
  return Number.isNaN(n) ? undefined : n;
}

function initialsFromName(form) {
  const a = String(form.primerNombre ?? '').trim();
  const b = String(form.primerApellido ?? '').trim();
  if (a && b) return `${a[0]}${b[0]}`.toUpperCase();
  if (a) return a.slice(0, 2).toUpperCase();
  return '?';
}

function isDefaultAvatar(url) {
  return !url || String(url).toLowerCase().includes('avatarpordefecto');
}

export default function CrearEntidadPage() {
  const navigate = useNavigate();
  const { documento: documentoParam } = useParams();
  const isEdit = Boolean(String(documentoParam ?? '').trim());
  const editDocumento = String(documentoParam ?? '').trim();

  const { user } = useAuth();
  const { documentoEmpresa, nombreComercialEmpresa } = useCompany();
  const { notifyOk, notifyError } = useAlerts();
  const photoInputRef = useRef(null);

  const [section, setSection] = useState('general');
  const [form, setForm] = useState(EMPTY);
  const [loadingFicha, setLoadingFicha] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [catalogs, setCatalogs] = useState({
    'tipo-documento': [],
    sexo: [],
    'identidad-genero': [],
    paises: [],
    municipios: [],
    'zona-territorial': [],
    etnia: [],
    discapacidad: [],
    ocupacion: [],
    parentesco: [],
  });

  const sectionIndex = SECTIONS.findIndex((s) => s.id === section);
  const current = SECTIONS[sectionIndex] ?? SECTIONS[0];
  const isLast = sectionIndex >= SECTIONS.length - 1;

  const set = (key) => (value) =>
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'fechaNacimiento') next.edad = calcEdad(value);
      if (key === 'observaciones' && value.length > OBS_MAX) {
        next.observaciones = value.slice(0, OBS_MAX);
      }
      return next;
    });

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const keys = [
          'tipo-documento',
          'sexo',
          'identidad-genero',
          'paises',
          'municipios',
          'zona-territorial',
          'etnia',
          'discapacidad',
          'ocupacion',
        ];
        const entries = await Promise.all(
          keys.map(async (k) => [k, await fetchPacienteCatalog(k)]),
        );
        const parentesco = await fetchParentescoCatalog();
        if (cancel) return;
        setCatalogs((prev) => ({
          ...prev,
          ...Object.fromEntries(entries),
          parentesco: Array.isArray(parentesco) ? parentesco : [],
        }));
      } catch {
        /* catálogos opcionales */
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!isEdit || !editDocumento) {
      setLoadingFicha(false);
      return undefined;
    }
    let cancel = false;
    setLoadingFicha(true);
    setError('');
    (async () => {
      try {
        const data = await fetchEntidad(editDocumento);
        if (cancel) return;
        setForm((prev) => {
          const next = { ...prev };
          for (const key of Object.keys(EMPTY)) {
            if (data[key] != null) next[key] = String(data[key]);
          }
          return next;
        });
        if (data.fotoUrl && !isDefaultAvatar(data.fotoUrl)) {
          setPhotoPreview(String(data.fotoUrl));
        }
      } catch (err) {
        if (cancel) return;
        const msg =
          err.response?.data?.message ??
          err.message ??
          'No se pudo cargar la ficha';
        setError(String(msg));
      } finally {
        if (!cancel) setLoadingFicha(false);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [isEdit, editDocumento]);

  useEffect(() => {
    return () => {
      if (photoPreview && photoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  const displayName = useMemo(() => {
    const n = [
      form.primerNombre,
      form.segundoNombre,
      form.primerApellido,
      form.segundoApellido,
    ]
      .map((p) => String(p ?? '').trim())
      .filter(Boolean)
      .join(' ');
    return n || (isEdit ? 'Editar paciente' : 'Nuevo paciente');
  }, [form, isEdit]);

  function goNext() {
    if (section === 'general') {
      if (!form.documento.trim() || !form.idTipoDocumento) {
        setError('Documento y tipo de documento son obligatorios.');
        return;
      }
      if (!form.primerApellido.trim() || !form.primerNombre.trim()) {
        setError('Primer apellido y primer nombre son obligatorios.');
        return;
      }
    }
    setError('');
    if (!isLast) setSection(SECTIONS[sectionIndex + 1].id);
  }

  function goPrev() {
    setError('');
    if (sectionIndex > 0) setSection(SECTIONS[sectionIndex - 1].id);
  }

  function onPickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (photoPreview && photoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function handleSave(e) {
    e?.preventDefault?.();
    setError('');

    if (!documentoEmpresa) {
      setError('Selecciona una empresa activa antes de guardar.');
      return;
    }
    const profesional = String(user?.documentoEntidad ?? '').trim();
    if (!profesional) {
      setError('No hay documento de profesional en la sesión.');
      return;
    }
    if (!form.documento.trim() || !form.idTipoDocumento) {
      setSection('general');
      setError('Documento y tipo de documento son obligatorios.');
      return;
    }
    if (!form.primerApellido.trim() || !form.primerNombre.trim()) {
      setSection('general');
      setError('Primer apellido y primer nombre son obligatorios.');
      return;
    }

    const doc = isEdit ? editDocumento : form.documento.trim();
    const body = {
      documentoEmpresa,
      documentoProfesional: profesional,
      documento: doc,
      idTipoDocumento: Number(form.idTipoDocumento),
      primerApellido: form.primerApellido.trim(),
      segundoApellido: form.segundoApellido.trim() || undefined,
      primerNombre: form.primerNombre.trim(),
      segundoNombre: form.segundoNombre.trim() || undefined,
      codigoHistoria: doc,
      observaciones: form.observaciones.trim() || undefined,
      noContrato: form.noContrato.trim() || undefined,
      registroMedico: form.registroMedico.trim() || undefined,
      fechaNacimiento: form.fechaNacimiento || undefined,
      edad: toIntOrOmit(form.edad),
      idSexo: toIntOrOmit(form.idSexo),
      idEstadoCivil: toIntOrOmit(form.idEstadoCivil),
      idZonaResidencia: toIntOrOmit(form.idZonaResidencia),
      acompanante: form.acompanante.trim() || undefined,
      telAcompanante: form.telAcompanante.trim() || undefined,
      documentoResponsable: form.documentoResponsable.trim() || undefined,
      idParentescoResponsable: toIntOrOmit(form.idParentescoResponsable),
      idEtnia: toIntOrOmit(form.idEtnia),
      idIdentidadGenero: toIntOrOmit(form.idIdentidadGenero),
      talla: form.talla.trim() || undefined,
      peso: form.peso.trim() || undefined,
      idDiscapacidad: toIntOrOmit(form.idDiscapacidad),
      comunidadEtnica: form.comunidadEtnica.trim() || undefined,
      alergias: form.alergias.trim() || undefined,
      alergeno: form.alergeno.trim() || undefined,
      idPaisNacionalidad: toIntOrOmit(form.idPaisNacionalidad),
      idPaisResidencia: toIntOrOmit(form.idPaisResidencia),
      idMunicipioResidencia: toIntOrOmit(form.idMunicipioResidencia),
      direccion: form.direccion.trim() || undefined,
      telefono1: form.telefono1.trim() || undefined,
      telefono2: form.telefono2.trim() || undefined,
      telefonoCelular: form.telefonoCelular.trim() || undefined,
      email: form.email.trim() || undefined,
      idCiudadDireccion: toIntOrOmit(form.idCiudadDireccion),
      laboralDireccion: form.laboralDireccion.trim() || undefined,
      laboralTelefono: form.laboralTelefono.trim() || undefined,
      laboralFax: form.laboralFax.trim() || undefined,
      laboralEmail: form.laboralEmail.trim() || undefined,
      laboralCodigoPostal: form.laboralCodigoPostal.trim() || undefined,
      laboralIdCiudad: toIntOrOmit(form.laboralIdCiudad),
      academicaDireccion: form.academicaDireccion.trim() || undefined,
      academicaTelefono: form.academicaTelefono.trim() || undefined,
      academicaFax: form.academicaFax.trim() || undefined,
      academicaEmail: form.academicaEmail.trim() || undefined,
      academicaCodigoPostal: form.academicaCodigoPostal.trim() || undefined,
      academicaIdCiudad: toIntOrOmit(form.academicaIdCiudad),
      remiteNombre: form.remiteNombre.trim() || undefined,
      remiteDireccion: form.remiteDireccion.trim() || undefined,
      remiteTelefono: form.remiteTelefono.trim() || undefined,
      remiteEmail: form.remiteEmail.trim() || undefined,
      remiteIdCiudad: toIntOrOmit(form.remiteIdCiudad),
      remiteIdOcupacion: toIntOrOmit(form.remiteIdOcupacion),
      familiarDocumento: form.familiarDocumento.trim() || undefined,
      familiarIdTipoDocumento: toIntOrOmit(form.familiarIdTipoDocumento),
      familiarPrimerApellido: form.familiarPrimerApellido.trim() || undefined,
      familiarSegundoApellido: form.familiarSegundoApellido.trim() || undefined,
      familiarPrimerNombre: form.familiarPrimerNombre.trim() || undefined,
      familiarSegundoNombre: form.familiarSegundoNombre.trim() || undefined,
      familiarTelefono: form.familiarTelefono.trim() || undefined,
      familiarEmail: form.familiarEmail.trim() || undefined,
      familiarIdParentesco: toIntOrOmit(form.familiarIdParentesco),
      familiarObservaciones: form.familiarObservaciones.trim() || undefined,
      epsDocumento: form.epsDocumento.trim() || undefined,
      epsIdTipoDocumento: toIntOrOmit(form.epsIdTipoDocumento),
      epsNombres: form.epsNombres.trim() || undefined,
      epsTelefono: form.epsTelefono.trim() || undefined,
      epsDireccion: form.epsDireccion.trim() || undefined,
      epsEmail: form.epsEmail.trim() || undefined,
      epsIdCiudad: toIntOrOmit(form.epsIdCiudad),
      prepagoDocumento: form.prepagoDocumento.trim() || undefined,
      prepagoIdTipoDocumento: toIntOrOmit(form.prepagoIdTipoDocumento),
      prepagoNombres: form.prepagoNombres.trim() || undefined,
      prepagoTelefono: form.prepagoTelefono.trim() || undefined,
      prepagoDireccion: form.prepagoDireccion.trim() || undefined,
      prepagoEmail: form.prepagoEmail.trim() || undefined,
      prepagoEmpresa: form.prepagoEmpresa.trim() || undefined,
      prepagoIdCiudad: toIntOrOmit(form.prepagoIdCiudad),
    };

    setSaving(true);
    try {
      const res = isEdit
        ? await updateEntidad(doc, body)
        : await createEntidad(body);
      if (photoFile) {
        try {
          await uploadPacienteFoto(doc, photoFile);
        } catch {
          /* foto opcional */
        }
      }
      await notifyOk(
        res?.message ??
          (isEdit ? `Paciente ${doc} actualizado` : `Paciente ${doc} creado`),
      );
      navigate('/principal/usuarios');
    } catch (err) {
      const raw = err.response?.data?.message;
      const msg = Array.isArray(raw)
        ? raw.join(', ')
        : (raw ??
          err.response?.data?.error ??
          err.message ??
          (isEdit
            ? 'No se pudo actualizar el paciente'
            : 'No se pudo crear el paciente'));
      setError(String(msg));
      await notifyError(String(msg));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page entidad-create-page">
      <header className="entidad-create-header">
        <div>
          <p className="page-eyebrow">
            <Link to="/principal/usuarios">Directorio / Pacientes</Link>
            {isEdit ? ' / Editar paciente' : ' / Nuevo paciente'}
          </p>
          <h1>{isEdit ? 'Editar paciente' : 'Nuevo paciente'}</h1>
          {nombreComercialEmpresa ? (
            <p className="muted np-empresa">Empresa: {nombreComercialEmpresa}</p>
          ) : null}
        </div>
        <div className="entidad-create-actions">
          <Link to="/principal/usuarios" className="btn-outline">
            Cancelar
          </Link>
          <button
            type="button"
            className="entidad-save-btn"
            disabled={saving || loadingFicha}
            onClick={() => void handleSave()}
          >
            {saving
              ? 'Guardando…'
              : isEdit
                ? 'Guardar cambios'
                : 'Guardar paciente'}
          </button>
        </div>
      </header>

      {error ? <div className="alert alert-error">{error}</div> : null}
      {loadingFicha ? (
        <p className="muted">Cargando ficha del paciente…</p>
      ) : null}

      <div className="entidad-create-layout">
        <aside className="entidad-create-nav" aria-label="Secciones">
          <p className="np-nav-heading">Secciones</p>
          {SECTIONS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className={
                section === s.id
                  ? 'entidad-nav-item entidad-nav-item--active'
                  : 'entidad-nav-item'
              }
              onClick={() => {
                setError('');
                setSection(s.id);
              }}
            >
              <span className="entidad-nav-step">{idx + 1}</span>
              <span className="entidad-nav-label">{s.label}</span>
            </button>
          ))}
        </aside>

        <form
          id="entidad-create-form"
          className="entidad-create-panel"
          onSubmit={(e) => {
            e.preventDefault();
            if (isLast) void handleSave(e);
            else goNext();
          }}
        >
          <div className="np-panel-top">
            <div className="np-photo-row">
              <div className="np-avatar" aria-hidden>
                {photoPreview ? (
                  <img src={photoPreview} alt="" className="np-avatar-img" />
                ) : (
                  <span className="np-avatar-initials">
                    {initialsFromName(form)}
                  </span>
                )}
              </div>
              <div className="np-photo-meta">
                <p className="np-photo-name">{displayName}</p>
                <button
                  type="button"
                  className="btn-outline np-photo-btn"
                  onClick={() => photoInputRef.current?.click()}
                >
                  {photoPreview ? 'Cambiar foto' : 'Agregar foto'}
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={onPickPhoto}
                />
              </div>
            </div>
            <p className="muted np-required-note">
              <span className="hc-required">*</span> Campos obligatorios
            </p>
          </div>

          <h2 className="np-section-title">{current.label}</h2>

          {section === 'general' && (
            <>
              <SectionBlock title="Identificación">
                <SelectInput
                  label="Tipo de documento"
                  required
                  value={form.idTipoDocumento}
                  onChange={set('idTipoDocumento')}
                  options={catalogs['tipo-documento']}
                  placeholder="Seleccione el tipo"
                />
                <TextInput
                  label="Número de documento"
                  required
                  value={form.documento}
                  onChange={set('documento')}
                  placeholder="Ingrese el número"
                  readOnly={isEdit}
                  disabled={isEdit}
                />
                <TextInput
                  label="Primer nombre"
                  required
                  value={form.primerNombre}
                  onChange={set('primerNombre')}
                  placeholder="Ingrese el primer nombre"
                />
                <TextInput
                  label="Segundo nombre"
                  value={form.segundoNombre}
                  onChange={set('segundoNombre')}
                  placeholder="Ingrese el segundo nombre"
                />
                <TextInput
                  label="Primer apellido"
                  required
                  value={form.primerApellido}
                  onChange={set('primerApellido')}
                  placeholder="Ingrese el primer apellido"
                />
                <TextInput
                  label="Segundo apellido"
                  value={form.segundoApellido}
                  onChange={set('segundoApellido')}
                  placeholder="Ingrese el segundo apellido"
                />
              </SectionBlock>

              <SectionBlock title="Datos administrativos">
                <Field label="N.º de historia clínica">
                  <input
                    className="hc-input"
                    value={form.documento.trim() || 'Automático'}
                    readOnly
                    disabled
                  />
                </Field>
                <TextInput
                  label="N.º de contrato"
                  value={form.noContrato}
                  onChange={set('noContrato')}
                  placeholder="Ingrese el número de contrato"
                />
                <TextInput
                  label="Registro médico"
                  value={form.registroMedico}
                  onChange={set('registroMedico')}
                  placeholder="Ingrese el registro médico"
                />
              </SectionBlock>

              <section className="np-block">
                <h3 className="np-block-title">Observaciones</h3>
                <Field label="Observación">
                  <textarea
                    className="hc-input np-textarea"
                    rows={4}
                    value={form.observaciones}
                    placeholder="Escribe una observación…"
                    maxLength={OBS_MAX}
                    onChange={(e) => set('observaciones')(e.target.value)}
                  />
                  <span className="np-counter">
                    {form.observaciones.length}/{OBS_MAX}
                  </span>
                </Field>
              </section>
            </>
          )}

          {section === 'complementaria' && (
            <SectionBlock title="Datos demográficos">
              <TextInput
                label="Fecha de nacimiento"
                type="date"
                value={form.fechaNacimiento}
                onChange={set('fechaNacimiento')}
              />
              <TextInput
                label="Edad"
                value={form.edad}
                onChange={set('edad')}
                readOnly
              />
              <SelectInput
                label="Sexo biológico"
                value={form.idSexo}
                onChange={set('idSexo')}
                options={catalogs.sexo}
              />
              <SelectInput
                label="Identidad de género"
                value={form.idIdentidadGenero}
                onChange={set('idIdentidadGenero')}
                options={catalogs['identidad-genero']}
              />
              <SelectInput
                label="Zona residencia"
                value={form.idZonaResidencia}
                onChange={set('idZonaResidencia')}
                options={catalogs['zona-territorial']}
              />
              <SelectInput
                label="Etnia"
                value={form.idEtnia}
                onChange={set('idEtnia')}
                options={catalogs.etnia}
              />
              <SelectInput
                label="Discapacidad"
                value={form.idDiscapacidad}
                onChange={set('idDiscapacidad')}
                options={catalogs.discapacidad}
              />
              <SelectInput
                label="País nacionalidad"
                value={form.idPaisNacionalidad}
                onChange={set('idPaisNacionalidad')}
                options={catalogs.paises}
              />
              <SelectInput
                label="País residencia"
                value={form.idPaisResidencia}
                onChange={set('idPaisResidencia')}
                options={catalogs.paises}
              />
              <SelectInput
                label="Municipio residencia"
                value={form.idMunicipioResidencia}
                onChange={set('idMunicipioResidencia')}
                options={catalogs.municipios}
              />
              <TextInput
                label="Talla (cm)"
                value={form.talla}
                onChange={set('talla')}
                placeholder="Ej. 170"
              />
              <TextInput
                label="Peso (kg)"
                value={form.peso}
                onChange={set('peso')}
                placeholder="Ej. 70"
              />
              <TextInput
                label="Comunidad étnica"
                value={form.comunidadEtnica}
                onChange={set('comunidadEtnica')}
              />
              <TextInput
                label="Acompañante"
                value={form.acompanante}
                onChange={set('acompanante')}
              />
              <TextInput
                label="Tel. acompañante"
                value={form.telAcompanante}
                onChange={set('telAcompanante')}
              />
              <TextInput
                label="Documento responsable"
                value={form.documentoResponsable}
                onChange={set('documentoResponsable')}
              />
              <SelectInput
                label="Parentesco responsable"
                value={form.idParentescoResponsable}
                onChange={set('idParentescoResponsable')}
                options={catalogs.parentesco}
              />
              <TextInput
                label="Alergias"
                value={form.alergias}
                onChange={set('alergias')}
              />
              <TextInput
                label="Alérgeno"
                value={form.alergeno}
                onChange={set('alergeno')}
              />
            </SectionBlock>
          )}

          {section === 'direccion' && (
            <SectionBlock title="Contacto y domicilio">
              <TextInput
                label="Dirección"
                value={form.direccion}
                onChange={set('direccion')}
                placeholder="Ingrese la dirección"
                className="np-span-2"
              />
              <SelectInput
                label="Ciudad"
                value={form.idCiudadDireccion}
                onChange={set('idCiudadDireccion')}
                options={catalogs.municipios}
              />
              <TextInput
                label="Teléfono 1"
                value={form.telefono1}
                onChange={set('telefono1')}
              />
              <TextInput
                label="Teléfono 2"
                value={form.telefono2}
                onChange={set('telefono2')}
              />
              <TextInput
                label="Celular"
                value={form.telefonoCelular}
                onChange={set('telefonoCelular')}
              />
              <TextInput
                label="E-mail"
                type="email"
                value={form.email}
                onChange={set('email')}
                placeholder="correo@ejemplo.com"
              />
            </SectionBlock>
          )}

          {section === 'laboral' && (
            <SectionBlock title="Información laboral">
              <TextInput
                label="Dirección laboral"
                value={form.laboralDireccion}
                onChange={set('laboralDireccion')}
                className="np-span-2"
              />
              <SelectInput
                label="Ciudad"
                value={form.laboralIdCiudad}
                onChange={set('laboralIdCiudad')}
                options={catalogs.municipios}
              />
              <TextInput
                label="Teléfono"
                value={form.laboralTelefono}
                onChange={set('laboralTelefono')}
              />
              <TextInput
                label="Fax"
                value={form.laboralFax}
                onChange={set('laboralFax')}
              />
              <TextInput
                label="E-mail"
                value={form.laboralEmail}
                onChange={set('laboralEmail')}
              />
              <TextInput
                label="Código postal"
                value={form.laboralCodigoPostal}
                onChange={set('laboralCodigoPostal')}
              />
            </SectionBlock>
          )}

          {section === 'academica' && (
            <SectionBlock title="Formación académica">
              <TextInput
                label="Dirección"
                value={form.academicaDireccion}
                onChange={set('academicaDireccion')}
                className="np-span-2"
              />
              <SelectInput
                label="Ciudad"
                value={form.academicaIdCiudad}
                onChange={set('academicaIdCiudad')}
                options={catalogs.municipios}
              />
              <TextInput
                label="Teléfono"
                value={form.academicaTelefono}
                onChange={set('academicaTelefono')}
              />
              <TextInput
                label="Fax"
                value={form.academicaFax}
                onChange={set('academicaFax')}
              />
              <TextInput
                label="E-mail"
                value={form.academicaEmail}
                onChange={set('academicaEmail')}
              />
              <TextInput
                label="Código postal"
                value={form.academicaCodigoPostal}
                onChange={set('academicaCodigoPostal')}
              />
            </SectionBlock>
          )}

          {section === 'remite' && (
            <SectionBlock title="Medio de remisión">
              <TextInput
                label="Nombre quien remite"
                value={form.remiteNombre}
                onChange={set('remiteNombre')}
                className="np-span-2"
              />
              <TextInput
                label="Dirección"
                value={form.remiteDireccion}
                onChange={set('remiteDireccion')}
                className="np-span-2"
              />
              <SelectInput
                label="Ciudad"
                value={form.remiteIdCiudad}
                onChange={set('remiteIdCiudad')}
                options={catalogs.municipios}
              />
              <TextInput
                label="Teléfono"
                value={form.remiteTelefono}
                onChange={set('remiteTelefono')}
              />
              <TextInput
                label="E-mail"
                value={form.remiteEmail}
                onChange={set('remiteEmail')}
              />
              <SelectInput
                label="Ocupación"
                value={form.remiteIdOcupacion}
                onChange={set('remiteIdOcupacion')}
                options={catalogs.ocupacion}
              />
            </SectionBlock>
          )}

          {section === 'familiar' && (
            <SectionBlock title="Grupo familiar">
              <TextInput
                label="Documento"
                value={form.familiarDocumento}
                onChange={set('familiarDocumento')}
              />
              <SelectInput
                label="Tipo documento"
                value={form.familiarIdTipoDocumento}
                onChange={set('familiarIdTipoDocumento')}
                options={catalogs['tipo-documento']}
              />
              <TextInput
                label="Primer apellido"
                value={form.familiarPrimerApellido}
                onChange={set('familiarPrimerApellido')}
              />
              <TextInput
                label="Segundo apellido"
                value={form.familiarSegundoApellido}
                onChange={set('familiarSegundoApellido')}
              />
              <TextInput
                label="Primer nombre"
                value={form.familiarPrimerNombre}
                onChange={set('familiarPrimerNombre')}
              />
              <TextInput
                label="Segundo nombre"
                value={form.familiarSegundoNombre}
                onChange={set('familiarSegundoNombre')}
              />
              <SelectInput
                label="Parentesco"
                value={form.familiarIdParentesco}
                onChange={set('familiarIdParentesco')}
                options={catalogs.parentesco}
              />
              <TextInput
                label="Teléfono"
                value={form.familiarTelefono}
                onChange={set('familiarTelefono')}
              />
              <TextInput
                label="E-mail"
                value={form.familiarEmail}
                onChange={set('familiarEmail')}
              />
              <Field label="Observaciones" className="np-span-2">
                <textarea
                  className="hc-input np-textarea"
                  rows={2}
                  value={form.familiarObservaciones}
                  onChange={(e) => set('familiarObservaciones')(e.target.value)}
                />
              </Field>
            </SectionBlock>
          )}

          {section === 'eps' && (
            <SectionBlock title="EPS">
              <TextInput
                label="Documento EPS"
                value={form.epsDocumento}
                onChange={set('epsDocumento')}
              />
              <SelectInput
                label="Tipo documento"
                value={form.epsIdTipoDocumento}
                onChange={set('epsIdTipoDocumento')}
                options={catalogs['tipo-documento']}
              />
              <TextInput
                label="Nombres"
                value={form.epsNombres}
                onChange={set('epsNombres')}
                className="np-span-2"
              />
              <TextInput
                label="Teléfono"
                value={form.epsTelefono}
                onChange={set('epsTelefono')}
              />
              <SelectInput
                label="Ciudad"
                value={form.epsIdCiudad}
                onChange={set('epsIdCiudad')}
                options={catalogs.municipios}
              />
              <TextInput
                label="Dirección"
                value={form.epsDireccion}
                onChange={set('epsDireccion')}
                className="np-span-2"
              />
              <TextInput
                label="E-mail"
                value={form.epsEmail}
                onChange={set('epsEmail')}
              />
            </SectionBlock>
          )}

          {section === 'prepago' && (
            <SectionBlock title="Medicina prepagada">
              <TextInput
                label="Documento"
                value={form.prepagoDocumento}
                onChange={set('prepagoDocumento')}
              />
              <SelectInput
                label="Tipo documento"
                value={form.prepagoIdTipoDocumento}
                onChange={set('prepagoIdTipoDocumento')}
                options={catalogs['tipo-documento']}
              />
              <TextInput
                label="Nombres"
                value={form.prepagoNombres}
                onChange={set('prepagoNombres')}
                className="np-span-2"
              />
              <TextInput
                label="Teléfono"
                value={form.prepagoTelefono}
                onChange={set('prepagoTelefono')}
              />
              <SelectInput
                label="Ciudad"
                value={form.prepagoIdCiudad}
                onChange={set('prepagoIdCiudad')}
                options={catalogs.municipios}
              />
              <TextInput
                label="Dirección"
                value={form.prepagoDireccion}
                onChange={set('prepagoDireccion')}
                className="np-span-2"
              />
              <TextInput
                label="E-mail"
                value={form.prepagoEmail}
                onChange={set('prepagoEmail')}
              />
              <TextInput
                label="Empresa"
                value={form.prepagoEmpresa}
                onChange={set('prepagoEmpresa')}
              />
            </SectionBlock>
          )}

          <div className="np-footer">
            <button
              type="button"
              className="btn-outline"
              disabled={sectionIndex <= 0 || saving}
              onClick={goPrev}
            >
              Anterior
            </button>
            <button
              type="submit"
              className="entidad-save-btn"
              disabled={saving || loadingFicha}
            >
              {isLast
                ? saving
                  ? 'Guardando…'
                  : isEdit
                    ? 'Guardar cambios'
                    : 'Guardar paciente'
                : 'Siguiente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
