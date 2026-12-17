/*
  CeereLITE — instalar / actualizar objetos SQL
  Ejecutar a mano en la base CeereSio (SSMS o sqlcmd).
  El API Nest no corre este archivo.

  Re-ejecutable: ALTER TABLE si falta la columna (COL_LENGTH) + CREATE OR ALTER VIEW
  (SQL Server 2016+).

  Convención de nombres
  ---------------------
  Lite Cnsta {Nombre}
  Ejemplo: [Lite Cnsta HcHistorial]

  - Siempre con espacios: "Lite Cnsta" + nombre en PascalCase.
  - En SQL y en Nest usar corchetes: dbo.[Lite Cnsta HcHistorial]
  - No usar el prefijo vw_Lite.

  Cómo cambiar de base
  --------------------
  1. Apuntar back/.env a la nueva base (DB_NAME=...).
  2. Ejecutar este script completo en esa base.
  3. La base debe ser CeereSio (tablas Entidad, CompromisoVI, Evaluación Entidad, etc.).

  Vistas Lite que crea este archivo (todas las lecturas JOIN del API)
  -------------------------------------------------------------------
  HC:        HcListaEvaluacion, HcListaNotaAclaratoria, HcHistorial,
             HcDocumentoAnexo, HcObservacion, HcNotaAclaratoria,
             HcEvaluacionDetalle, HcPacienteCabecera, HcPacienteSnapshot,
             HcPacienteDemografia
  Pacientes: ListaPaciente
  Empresa:   Empresa, UsuarioPerfil, TipoEvaluacion
  Agenda:    AgendaCitas, AgendaProfesional, AgendaTipoCompromiso,
             AgendaProcedimientos, AgendaCitaProcedimientos,
             AgendaPrimaria, AgendaSecundaria
  Presupuesto: PresupuestoTratamiento, PresupuestoTipoTarifa,
               PresupuestoTratamientoItems, PresupuestoPrecioVenta,
               PresupuestoProfesionalTratamiento, PresupuestoNro
  Odontograma: OdontogramaHistorial, OdontogramaFotoVigente

  Scripts opcionales (misma carpeta back/sql/)
  --------------------------------------------
  limpiar-hc-t3-t9.sql
    DROP trigger + función T3/T9 (si hubo pruebas previas).
  trigger-hc-corregir-edad-fnac-t3-t9.sql
    AFTER INSERT+UPDATE: al guardar/tocar formato (tipo 4), corrige T3/T9
    en TODAS las HC formato del paciente; edad = fnac vs fecha de ESA evaluación.
    (CeereSio “update” = INSERT; solo UPDATE no alcanza.)
    Experimental; si CeereSio falla → limpiar-hc-t3-t9.sql
  fix-hc-t3-t9-batch.sql
    Mantenimiento opcional (CeereSio cerrado). Lite también puede corregir en Node.

  No van aquí (objetos nativos de Ceere; deben existir en la clínica)
  -------------------------------------------------------------------
  Login: Contraseña + Entidad
  Foto: Entidad.[Foto Entidad]
  Altas agenda: CompromisoVI / CompromisoVII
  Altas HC: Evaluación Entidad, Entidad Observacion, Historia Clinica CAPF Notas Aclaratorias
  Alta odontograma: [PA Evaluación Entidad Odontograma Insertar]
                    (tampoco se redefinen Selección ni PA Foto Odontograma Selección)
  Paciente 1888: Entidad1888, sp_Paciente_Guardar, vistas [Cnsta * 1888]
  Relacionador (opcional): [Cnsta Relacionador Usuarios Info]
  Catálogo: Parentesco
  RDA: [Cnsta … 1888] de rda.service.ts

  Cómo agregar una consulta nueva
  -------------------------------
  1. CREATE OR ALTER VIEW dbo.[Lite Cnsta Nombre] en este archivo.
  2. SELECT … FROM dbo.[Lite Cnsta Nombre] WHERE … en el servicio Nest.
  3. Volver a ejecutar este script en SQL Server.
  4. Anotar el paso en el .md del módulo (docs/). El odontograma está en docs/odontograma.md.

  Columnas Lite (ALTER si no existen)
  -----------------------------------
  CompromisoVI: Documento Empresa, Documento Personal, DocumentoCambioCita,
                Hora Fin CompromisoVI
  Compromiso:   Documento Empresa
  Evaluación Entidad: Documento Usuario/Empresa/Profesional, Id Estado Web,
                      Con Orden, Sincronizado, PreguntarControl, Rips, Id Terminal
*/

DROP VIEW IF EXISTS dbo.vw_LiteHcListaEvaluacion;
DROP VIEW IF EXISTS dbo.vw_LiteHcListaNotaAclaratoria;
DROP VIEW IF EXISTS dbo.vw_LiteHcHistorial;
DROP VIEW IF EXISTS dbo.vw_LiteHcDocumentoAnexo;
DROP VIEW IF EXISTS dbo.vw_LiteHcObservacion;
DROP VIEW IF EXISTS dbo.vw_LiteHcNotaAclaratoria;
DROP VIEW IF EXISTS dbo.vw_LiteHcEvaluacionDetalle;
DROP VIEW IF EXISTS dbo.vw_LiteHcPacienteCabecera;
DROP VIEW IF EXISTS dbo.vw_LiteHcPacienteSnapshot;
DROP VIEW IF EXISTS dbo.vw_LitePacienteAgenda;
DROP VIEW IF EXISTS dbo.[Lite Cnsta PacienteAgenda];
DROP VIEW IF EXISTS dbo.vw_LiteEmpresa;
DROP VIEW IF EXISTS dbo.vw_LiteUsuarioPerfil;
DROP VIEW IF EXISTS dbo.vw_LiteTipoEvaluacion;
GO

-- =============================================================================
-- Columnas Lite que pueden faltar en bases Ceere antiguas.
-- Idempotente: si COL_LENGTH no es NULL, no altera.
-- Tipos: documentos nvarchar(50); horas datetime; flags de evaluación int.
-- =============================================================================

-- CompromisoVI (alta, edición y cambio de estado de citas)
IF COL_LENGTH('dbo.CompromisoVI', 'Documento Empresa') IS NULL
  ALTER TABLE dbo.CompromisoVI ADD [Documento Empresa] nvarchar(50) NULL;
GO

IF COL_LENGTH('dbo.CompromisoVI', 'Documento Personal') IS NULL
  ALTER TABLE dbo.CompromisoVI ADD [Documento Personal] nvarchar(50) NULL;
GO

IF COL_LENGTH('dbo.CompromisoVI', 'DocumentoCambioCita') IS NULL
  ALTER TABLE dbo.CompromisoVI ADD [DocumentoCambioCita] nvarchar(50) NULL;
GO

IF COL_LENGTH('dbo.CompromisoVI', 'Hora Fin CompromisoVI') IS NULL
  ALTER TABLE dbo.CompromisoVI ADD [Hora Fin CompromisoVI] datetime NULL;
GO

-- Compromiso (filtro de espacios primaria/secundaria por empresa)
IF COL_LENGTH('dbo.Compromiso', 'Documento Empresa') IS NULL
  ALTER TABLE dbo.Compromiso ADD [Documento Empresa] nvarchar(50) NULL;
GO

-- Evaluación Entidad (alta de evolución)
IF COL_LENGTH('dbo.[Evaluación Entidad]', 'Documento Usuario') IS NULL
  ALTER TABLE dbo.[Evaluación Entidad] ADD [Documento Usuario] nvarchar(50) NULL;
GO

IF COL_LENGTH('dbo.[Evaluación Entidad]', 'Documento Empresa') IS NULL
  ALTER TABLE dbo.[Evaluación Entidad] ADD [Documento Empresa] nvarchar(50) NULL;
GO

IF COL_LENGTH('dbo.[Evaluación Entidad]', 'Documento Profesional') IS NULL
  ALTER TABLE dbo.[Evaluación Entidad] ADD [Documento Profesional] nvarchar(50) NULL;
GO

IF COL_LENGTH('dbo.[Evaluación Entidad]', 'Id Estado Web') IS NULL
  ALTER TABLE dbo.[Evaluación Entidad] ADD [Id Estado Web] int NULL;
GO

IF COL_LENGTH('dbo.[Evaluación Entidad]', 'Con Orden') IS NULL
  ALTER TABLE dbo.[Evaluación Entidad] ADD [Con Orden] int NULL;
GO

IF COL_LENGTH('dbo.[Evaluación Entidad]', 'Sincronizado') IS NULL
  ALTER TABLE dbo.[Evaluación Entidad] ADD [Sincronizado] int NULL;
GO

IF COL_LENGTH('dbo.[Evaluación Entidad]', 'PreguntarControl') IS NULL
  ALTER TABLE dbo.[Evaluación Entidad] ADD [PreguntarControl] int NULL;
GO

IF COL_LENGTH('dbo.[Evaluación Entidad]', 'Rips') IS NULL
  ALTER TABLE dbo.[Evaluación Entidad] ADD [Rips] int NULL;
GO

IF COL_LENGTH('dbo.[Evaluación Entidad]', 'Id Terminal') IS NULL
  ALTER TABLE dbo.[Evaluación Entidad] ADD [Id Terminal] int NULL;
GO

-- =============================================================================
-- Lite Cnsta HcListaEvaluacion
-- Usado por: GET /evolucion/paciente/:documento/evoluciones (origen evolucion)
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta HcListaEvaluacion]
AS
SELECT eve.[Id Evaluación Entidad],
       eve.[Id Tipo de Evaluación],
       eve.[Fecha Evaluación Entidad],
       eve.[Documento Entidad],
       CASE
         WHEN eve.[Id Estado] = 7 THEN N'Cerrado'
         WHEN eve.[Id Estado] = 8 THEN N'Abierto'
         ELSE N''
       END AS [Estado],
       FORMAT(eve.[Fecha Evaluación Entidad], 'hh:mm tt') AS [Hora]
FROM [Evaluación Entidad] AS eve
WHERE eve.[Id Tipo de Evaluación] IN (1, 4);
GO

-- =============================================================================
-- Lite Cnsta HcListaNotaAclaratoria
-- Usado por: GET /evolucion/paciente/:documento/evoluciones (origen nota)
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta HcListaNotaAclaratoria]
AS
SELECT n.[Id Historia Clinica CAPF Notas Aclaratorias],
       n.[Fecha Historia Clinica CAPF Notas Aclaratorias],
       n.[Documento Usuario],
       FORMAT(n.[Fecha Historia Clinica CAPF Notas Aclaratorias], 'hh:mm tt') AS [Hora]
FROM [Historia Clinica CAPF Notas Aclaratorias] AS n;
GO

-- =============================================================================
-- Lite Cnsta HcHistorial
-- Usado por: GET /evolucion/paciente/:documento/historial
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta HcHistorial]
AS
SELECT eve.[Id Evaluación Entidad],
       eve.[Id Tipo de Evaluación],
       eve.[Fecha Evaluación Entidad],
       eve.[Documento Entidad],
       enpro.[Nombre Completo Entidad] AS [Nombre Profesional],
       eve.[Diagnóstico General Evaluación Entidad] AS [Diagnostico General],
       eve.[Diagnóstico Específico Evaluación Entidad] AS [Diagnostico especifico]
FROM [Evaluación Entidad] AS eve
LEFT JOIN Entidad AS enpro
  ON eve.[Documento Profesional] = enpro.[Documento Entidad]
WHERE eve.[Id Tipo de Evaluación] IN (1, 4);
GO

-- =============================================================================
-- Lite Cnsta HcDocumentoAnexo
-- Usado por: listado, apertura y secuencia de documentos anexos
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta HcDocumentoAnexo]
AS
SELECT a.[Id Documento Anexo],
       a.[Documento Anexo],
       a.[Fecha Documento Anexo],
       a.[Descripción Documento Anexo],
       a.[Documento Entidad]
FROM [Documento Anexo] AS a;
GO

-- =============================================================================
-- Lite Cnsta HcObservacion
-- Usado por: GET /evolucion/paciente/:documento/observaciones
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta HcObservacion]
AS
SELECT o.IdEntidadObservacion,
       o.[Fecha Nota Aclaratoria],
       o.Observacion,
       o.[Id Estado],
       o.[Documento Usuario],
       en.[Primer Nombre Entidad] AS [Primer Nombre Usuario],
       en.[Primer Apellido Entidad] AS [Primer Apellido Usuario]
FROM [Entidad Observacion] AS o
LEFT JOIN Entidad AS en
  ON o.[Documento Usuario Sistema] = en.[Documento Entidad];
GO

-- =============================================================================
-- Lite Cnsta HcNotaAclaratoria
-- Usado por: GET /evolucion/notas-aclaratorias/:id
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta HcNotaAclaratoria]
AS
SELECT n.[Id Historia Clinica CAPF Notas Aclaratorias],
       n.[Fecha Historia Clinica CAPF Notas Aclaratorias],
       n.[Nota Aclaratoria Historia Clinica CAPF Notas Aclaratorias],
       n.[Documento Usuario],
       en.[Nombre Completo Entidad] AS [Nombre Profesional]
FROM [Historia Clinica CAPF Notas Aclaratorias] AS n
LEFT JOIN Entidad AS en
  ON n.[Documento Usuario Sistema] = en.[Documento Entidad];
GO

-- =============================================================================
-- Lite Cnsta HcEvaluacionDetalle
-- Usado por: GET /evolucion/:id
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta HcEvaluacionDetalle]
AS
SELECT eve.[Id Evaluación Entidad],
       tpe.[Tipo de Evaluación],
       eve.[Id Tipo de Evaluación],
       LTRIM(RTRIM(eve.[Documento Profesional])) AS [Documento Profesional],
       enpro.[Nombre Completo Entidad] AS [Nombre Profesional],
       LTRIM(RTRIM(enpro.[Firma Entidad])) AS [Firma Archivo Profesional],
       eve.[Fecha Evaluación Entidad],
       en.[Nombre Completo Entidad] AS [Nombre Paciente],
       eve.[Documento Entidad] AS [Documento Paciente],
       eve.[Dirección Domicilio],
       eve.[Id Ciudad],
       Ciudad.Ciudad,
       eve.[Teléfono Domicilio],
       eve.[Fecha Nacimiento],
       eve.[Edad Entidad Evaluación Entidad] AS [Edad Paciente],
       eve.[Id Unidad de Medida Edad],
       ume.[Descripción Unidad de Medida Edad] AS [Unidad Medida],
       eve.[Id Sexo],
       Sexo.[Descripción Sexo],
       eve.[Id Estado Civil],
       ec.[Estado Civil],
       eve.[Id Ocupación],
       oc.Ocupación,
       eve.[Documento Aseguradora],
       enase.[Nombre Completo Entidad] AS [Nombre Aseguradora],
       eve.[Id Tipo de Afiliado],
       tpa.[Tipo de Afiliado],
       eve.[Acompañante Evaluación Entidad] AS [Acompanante],
       eve.[Id Parentesco],
       pa.Parentesco AS [Parentesco Acompanante],
       eve.[Teléfono Acompañante],
       eve.[Responsable Evaluación Entidad] AS [Responsable],
       eve.[Id Parentesco Responsable],
       pr.Parentesco AS [Parentesco Responsable],
       eve.[Teléfono Responsable],
       eve.[Diagnóstico General Evaluación Entidad] AS [Diagnostico General],
       eve.[Diagnóstico Específico Evaluación Entidad] AS [Diagnostico especifico],
       LTRIM(RTRIM(eve.[Firma Evaluación Entidad])) AS [Firma Archivo Paciente],
       CASE
         WHEN NULLIF(LTRIM(RTRIM(eve.[Firma Evaluación Entidad])), '') IS NULL THEN 0
         ELSE 1
       END AS [Tiene Firma Paciente]
FROM [Evaluación Entidad] AS eve
LEFT JOIN [Tipo de Evaluación] AS tpe
  ON eve.[Id Tipo de Evaluación] = tpe.[Id Tipo de Evaluación]
LEFT JOIN Entidad AS en
  ON eve.[Documento Entidad] = en.[Documento Entidad]
LEFT JOIN Entidad AS enpro
  ON eve.[Documento Profesional] = enpro.[Documento Entidad]
LEFT JOIN Ciudad
  ON eve.[Id Ciudad] = Ciudad.[Id Ciudad]
LEFT JOIN [Unidad de Medida Edad] AS ume
  ON eve.[Id Unidad de Medida Edad] = ume.[Id Unidad de Medida Edad]
LEFT JOIN Sexo
  ON eve.[Id Sexo] = Sexo.[Id Sexo]
LEFT JOIN [Estado Civil] AS ec
  ON eve.[Id Estado Civil] = ec.[Id Estado Civil]
LEFT JOIN Ocupación AS oc
  ON eve.[Id Ocupación] = oc.[Id Ocupación]
LEFT JOIN Entidad AS enase
  ON eve.[Documento Aseguradora] = enase.[Documento Entidad]
LEFT JOIN [Tipo de Afiliado] AS tpa
  ON eve.[Id Tipo de Afiliado] = tpa.[Id Tipo de Afiliado]
LEFT JOIN Parentesco AS pa
  ON eve.[Id Parentesco] = pa.[Id Parentesco]
LEFT JOIN Parentesco AS pr
  ON eve.[Id Parentesco Responsable] = pr.[Id Parentesco]
WHERE eve.[Id Tipo de Evaluación] IN (1, 4);
GO

-- =============================================================================
-- Lite Cnsta HcPacienteCabecera
-- Usado por: GET /evolucion/paciente/:documento/hc
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta HcPacienteCabecera]
AS
SELECT en.[Nombre Completo Entidad] AS [Nombre Paciente],
       en.[Documento Entidad] AS [Documento Paciente],
       en.[Id Tipo de Documento] AS [Id Tipo Documento],
       td.[Descripción Tipo de Documento] AS [Tipo Documento],
       en.[Primer Apellido Entidad] AS [Primer Apellido Paciente],
       en.[Segundo Apellido Entidad] AS [Segundo Apellido Paciente],
       en.[Primer Nombre Entidad] AS [Primer Nombre Paciente],
       en.[Segundo Nombre Entidad] AS [Segundo Nombre Paciente],
       en2.[Dirección EntidadII] AS [Direccion Paciente],
       Ciudad.[Id Ciudad],
       Ciudad.Ciudad,
       en2.[Teléfono Celular EntidadII] AS [Celular Paciente],
       CONVERT(DATE, en3.[Fecha Nacimiento EntidadIII], 101) AS [Fecha Nacimiento Paciente],
       en3.[Edad EntidadIII] AS [Edad Paciente],
       en3.[Id Unidad de Medida Edad],
       ume.[Descripción Unidad de Medida Edad],
       Sexo.[Id Sexo],
       Sexo.[Descripción Sexo] AS Sexo,
       en3.[Id Estado Civil],
       esc.[Estado Civil],
       ocu.[Id Ocupación],
       ocu.Ocupación,
       en24.[Id Tipo de Afiliado],
       tpa.[Descripción Tipo de Afiliado],
       en24.[Documento Entidad Prepago] AS [Documento EPS],
       en3.[Acompañante EntidadIII] AS [Nombre Responsable],
       en3.[Id Parentesco],
       en3.[Tel Acompañante EntidadIII] AS [Teléfono Responsable]
FROM Entidad AS en
LEFT JOIN [Tipo de Documento] AS td
  ON en.[Id Tipo de Documento] = td.[Id Tipo de Documento]
LEFT JOIN EntidadII AS en2
  ON en.[Documento Entidad] = en2.[Documento Entidad]
LEFT JOIN EntidadIII AS en3
  ON en.[Documento Entidad] = en3.[Documento Entidad]
LEFT JOIN Ciudad
  ON en2.[Id Ciudad] = Ciudad.[Id Ciudad]
LEFT JOIN Sexo
  ON en3.[Id Sexo] = Sexo.[Id Sexo]
LEFT JOIN [Estado Civil] AS esc
  ON en3.[Id Estado Civil] = esc.[Id Estado Civil]
LEFT JOIN EntidadVI AS en6
  ON en.[Documento Entidad] = en6.[Documento Entidad]
LEFT JOIN Ocupación AS ocu
  ON en6.[Id Ocupación] = ocu.[Id Ocupación]
LEFT JOIN EntidadXXIV AS en24
  ON en.[Documento Entidad] = en24.[Documento Entidad]
LEFT JOIN [Tipo de Afiliado] AS tpa
  ON en24.[Id Tipo de Afiliado] = tpa.[Id Tipo de Afiliado]
LEFT JOIN Entidad AS enr
  ON en3.[Documento Responsable] = enr.[Documento Entidad]
LEFT JOIN [Unidad de Medida Edad] AS ume
  ON en3.[Id Unidad de Medida Edad] = ume.[Id Unidad de Medida Edad];
GO

-- =============================================================================
-- Lite Cnsta HcPacienteSnapshot
-- Usado por: GET /evolucion/paciente/:documento/datos (snapshot evolución)
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta HcPacienteSnapshot]
AS
SELECT en.[Documento Entidad],
       Ciudad.[Id Ciudad],
       en3.[Id Estado Civil],
       en24.[Documento Entidad Prepago] AS [Documento EPS],
       eps.[Nombre Completo Entidad] AS [Nombre EPS],
       en24.[Id Tipo de Afiliado],
       tpa.[Descripción Tipo de Afiliado] AS [Tipo de Afiliado],
       en2.[Teléfono No 1 EntidadII] AS [Teléfono 1],
       en2.[Teléfono Celular EntidadII] AS Celular,
       en2.[E-mail Nro 1 EntidadII] AS Email,
       en3.[Id Parentesco],
       en3.[Acompañante EntidadIII] AS [Nombre Responsable],
       en3.[Tel Acompañante EntidadIII] AS [Teléfono Responsable],
       en3.[Id Unidad de Medida Edad],
       ume.[Descripción Unidad de Medida Edad]
FROM Entidad AS en
LEFT JOIN EntidadII AS en2
  ON en.[Documento Entidad] = en2.[Documento Entidad]
LEFT JOIN EntidadIII AS en3
  ON en.[Documento Entidad] = en3.[Documento Entidad]
LEFT JOIN Ciudad
  ON en2.[Id Ciudad] = Ciudad.[Id Ciudad]
LEFT JOIN EntidadXXIV AS en24
  ON en.[Documento Entidad] = en24.[Documento Entidad]
LEFT JOIN Entidad AS eps
  ON en24.[Documento Entidad Prepago] = eps.[Documento Entidad]
LEFT JOIN [Tipo de Afiliado] AS tpa
  ON en24.[Id Tipo de Afiliado] = tpa.[Id Tipo de Afiliado]
LEFT JOIN [Unidad de Medida Edad] AS ume
  ON en3.[Id Unidad de Medida Edad] = ume.[Id Unidad de Medida Edad];
GO

-- =============================================================================
-- Lite Cnsta HcPacienteDemografia
-- Usado por: GET /evolucion/paciente/:documento/datos (panel Datos del paciente)
-- Solo LEFT JOIN: el paciente aparece aunque falten ciudad, ocupación o EPS.
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta HcPacienteDemografia]
AS
SELECT en.[Documento Entidad] AS DocumentoPaciente,
       en.[Id Tipo de Documento] AS IdTipoDocumento,
       td.[Descripción Tipo de Documento] AS DescripcionTipoDocumento,
       td.[Tipo de Documento] AS TipoDocumentoBase,
       en.[Primer Apellido Entidad] AS PrimerApellido,
       en.[Segundo Apellido Entidad] AS SegundoApellido,
       en.[Primer Nombre Entidad] AS PrimerNombre,
       en.[Segundo Nombre Entidad] AS SegundoNombre,
       en.[Nombre Completo Entidad] AS NombreCompleto,
       Sexo.[Descripción Sexo] AS SexoPaciente,
       Sexo.[Descripción Sexo] AS Sexo,
       en3.[Id Sexo] AS IdSexo,
       en3.[Edad EntidadIII] AS Edad,
       en2.[Dirección EntidadII] AS Direccion,
       COALESCE(
         NULLIF(LTRIM(RTRIM(en2.[Teléfono Celular EntidadII])), ''),
         NULLIF(LTRIM(RTRIM(en2.[Teléfono No 1 EntidadII])), '')
       ) AS Telefono,
       en3.[Fecha Nacimiento EntidadIII] AS FechaNacimiento,
       Ciudad.[Id Ciudad] AS IdMunicipioResidencia,
       Ciudad.Ciudad AS NombreMunicipioResidencia,
       ocu.[Id Ocupación] AS IdOcupacion,
       ocu.[Código Ocupación] AS CodigoOcupacion,
       ocu.Ocupación AS Ocupacion,
       ocu.[Descripción Ocupación] AS DescripcionOcupacion,
       en.[Foto Entidad] AS FotoArchivo
FROM Entidad AS en
LEFT JOIN [Tipo de Documento] AS td
  ON en.[Id Tipo de Documento] = td.[Id Tipo de Documento]
LEFT JOIN EntidadII AS en2
  ON en.[Documento Entidad] = en2.[Documento Entidad]
LEFT JOIN EntidadIII AS en3
  ON en.[Documento Entidad] = en3.[Documento Entidad]
LEFT JOIN Sexo
  ON en3.[Id Sexo] = Sexo.[Id Sexo]
LEFT JOIN EntidadVI AS en6
  ON en.[Documento Entidad] = en6.[Documento Entidad]
LEFT JOIN Ocupación AS ocu
  ON en6.[Id Ocupación] = ocu.[Id Ocupación]
LEFT JOIN Ciudad
  ON en2.[Id Ciudad] = Ciudad.[Id Ciudad];
GO

-- =============================================================================
-- Lite Cnsta ListaPaciente
-- Usado por: GET /users (listado de pacientes)
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta ListaPaciente]
AS
SELECT COALESCE(TipoDoc.[Tipo de Documento] + ' ', '') + COALESCE(Ent.[Documento Entidad], '') AS id2,
       Ent.[Documento Entidad] AS id,
       Ent.[Nombre Completo Entidad] AS name,
       N'Paciente' AS role,
       N'Desarrollador' AS team,
       EstaEnt.[Estado Entidad] AS status,
       EntIII.[Edad EntidadIII] AS age,
       Ent.[Foto Entidad] AS avatar,
       EntII.[E-mail Nro 1 EntidadII] AS email,
       TipoEnt.[Descripción Tipo Entidad] AS tipoentidad
FROM Entidad AS Ent
INNER JOIN EntidadII AS EntII
  ON Ent.[Documento Entidad] = EntII.[Documento Entidad]
INNER JOIN [Función Por Entidad] AS FunEnt
  ON Ent.[Documento Entidad] = FunEnt.[Documento Entidad]
INNER JOIN EntidadIII AS EntIII
  ON EntII.[Documento Entidad] = EntIII.[Documento Entidad]
INNER JOIN [Tipo de Documento] AS TipoDoc
  ON Ent.[Id Tipo de Documento] = TipoDoc.[Id Tipo de Documento]
INNER JOIN [Estado Entidad] AS EstaEnt
  ON EntIII.[Id Estado Entidad] = EstaEnt.[Id Estado Entidad]
INNER JOIN [Tipo Entidad] AS TipoEnt
  ON EntIII.[Id Tipo Entidad] = TipoEnt.[Id Tipo Entidad]
WHERE (Ent.[Nombre Completo Entidad] LIKE '%[^ ]%')
  AND (FunEnt.[Id Función] = 3);
GO

-- =============================================================================
-- Lite Cnsta Empresa
-- Usado por: GET /company, GET /company/:doc, resolveDocumentoEmpresa
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta Empresa]
AS
SELECT em.[Documento Empresa] AS DocumentoEmpresa,
       em.[Nombre Comercial Empresa] AS NombreComercialEmpresa,
       em.[Nombre Comercial Empresa] AS NombreEmpresa,
       em3.[Dirección EmpresaIII] AS DireccionEmpresa,
       em3.[Teléfono No 1 EmpresaIII] AS TelefonoEmpresa,
       em3.[E-mail 1 EmpresaIII] AS CorreoEmpresa
FROM Empresa AS em
LEFT JOIN EmpresaIII AS em3
  ON em.[Documento Empresa] = em3.[Documento Empresa];
GO

-- =============================================================================
-- Lite Cnsta UsuarioPerfil
-- Usado por: GET /auth/me (sin columna de contraseña)
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta UsuarioPerfil]
AS
SELECT Contraseña.[Nombre de Usuario] AS username,
       en.[Documento Entidad] AS documentoEntidad,
       en.[Nombre Completo Entidad] AS nombreUsuario,
       en.[Primer Nombre Entidad] AS primerNombre,
       en.[Segundo Nombre Entidad] AS segundoNombre,
       en.[Primer Apellido Entidad] AS primerApellido,
       en.[Segundo Apellido Entidad] AS segundoApellido,
       NULLIF(LTRIM(RTRIM(en2.[E-mail Nro 1 EntidadII])), '') AS email,
       COALESCE(
         NULLIF(LTRIM(RTRIM(en2.[Teléfono Celular EntidadII])), ''),
         NULLIF(LTRIM(RTRIM(en2.[Teléfono No 1 EntidadII])), '')
       ) AS telefono,
       en.[Foto Entidad] AS foto,
       Contraseña.[Id Nivel] AS idNivel
FROM Contraseña
INNER JOIN Entidad AS en
  ON Contraseña.[Documento Entidad] = en.[Documento Entidad]
LEFT JOIN EntidadII AS en2
  ON en.[Documento Entidad] = en2.[Documento Entidad];
GO

-- =============================================================================
-- Lite Cnsta TipoEvaluacion
-- Usado por: GET /evolucion/tipos-evaluacion
-- [Tipo de Evaluación] no tiene Id Estado: se listan todos los tipos.
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta TipoEvaluacion]
AS
SELECT [Id Tipo de Evaluación],
       [Tipo de Evaluación],
       [Descripción Tipo de Evaluación]
FROM [Tipo de Evaluación];
GO

-- =============================================================================
-- Lite Cnsta AgendaCitas
-- Fuente: dbo.CompromisoVI (citas).
-- Usado por: GET /api/v1/agenda/citas?fecha=yyyy-MM-dd&documentoEmpresa=
--
-- ColorTipo: decimal OLE/BGR de [Tipo Compromiso].[Descripción Tipo Compromiso]
-- (p. ej. 65535 = amarillo). Front: R = n & 255, G = (n >> 8) & 255, B = (n >> 16) & 255.
--
-- Nest (AgendaService.listCitasDelDia):
--   SELECT IdCita, Fecha, HoraInicio, Hora, HoraFin, IdEstado,
--          IdTipoCompromiso, TipoCompromiso, ColorTipo,
--          DocumentoPaciente, NombrePaciente, TelefonoPaciente,
--          DocumentoProfesional, NombreProfesional,
--          Motivo, Estado, DocumentoEmpresa
--   FROM dbo.[Lite Cnsta AgendaCitas]
--   WHERE Fecha >= CONVERT(datetime, @0, 120)   -- 'yyyy-MM-dd 00:00:00'
--     AND Fecha <  CONVERT(datetime, @1, 120)   -- día siguiente 00:00:00
--     AND LTRIM(RTRIM(ISNULL(DocumentoEmpresa, N''))) = LTRIM(RTRIM(@2))
--   ORDER BY NombreProfesional, HoraInicio, IdCita
--
-- Choque al crear (POST /agenda/citas). Canceladas: 60, 61, 62, 63, 64, 71.
--   SELECT TOP 1 [Id CompromisoVI]
--   FROM dbo.CompromisoVI
--   WHERE LTRIM(RTRIM([Entidad Responsable])) = LTRIM(RTRIM(@profesional))
--     AND [Fecha Inicio CompromisoVI] >= CONVERT(datetime, @desde, 120)
--     AND [Fecha Inicio CompromisoVI] < CONVERT(datetime, @hastaExcl, 120)
--     AND ISNULL([Id Estado], 0) NOT IN (60, 61, 62, 63, 64, 71)
--     AND CONVERT(time, [Hora Inicio CompromisoVI]) < CONVERT(time, @horaFin)
--     AND CONVERT(time, ISNULL([Hora Fin CompromisoVI], [Hora Inicio CompromisoVI]))
--         > CONVERT(time, @horaInicio)
--     AND (@idCita IS NULL OR [Id CompromisoVI] <> @idCita)  -- PATCH: no chocar consigo
--
-- Alta (POST /agenda/citas). Id Estado 58 = Vigente. Horas: 1899-12-30 + HH:mm.
-- Duración = horaInicio/horaFin del cliente (sin default de 30 min).
--   INSERT INTO dbo.CompromisoVI (
--     [Entidad Principal], [Entidad Responsable], [Descripción CompromisoIV],
--     [Fecha Inicio CompromisoVI], [Fecha Fin CompromisoVI],
--     [Hora Inicio CompromisoVI], [Hora Fin CompromisoVI],
--     [Id Tipo Compromiso], [Entidad Atendida], [Entidad Que Atendio],
--     [Fecha Digitacián CompromisoVI], [Id Estado],
--     [Documento Personal], [Documento Empresa]
--   )
--   OUTPUT INSERTED.[Id CompromisoVI]
--   VALUES (
--     @paciente, @profesional, @motivo,
--     @fecha00, @fecha00, @horaIni, @horaFin,
--     @idTipo, @paciente, @profesional,
--     SYSUTCDATETIME(), 58, @usuarioJwt, @empresa
--   )
--
-- Edición (PATCH /agenda/citas/:id). Duración = horaInicio/horaFin del cliente (sin default de 30 min).
--   UPDATE dbo.CompromisoVI
--   SET [Entidad Principal] = @paciente, [Entidad Responsable] = @profesional,
--       [Descripción CompromisoIV] = @motivo,
--       [Fecha Inicio CompromisoVI] = @fecha00, [Fecha Fin CompromisoVI] = @fecha00,
--       [Hora Inicio CompromisoVI] = @horaIni, [Hora Fin CompromisoVI] = @horaFin,
--       [Id Tipo Compromiso] = @idTipo,
--       [Entidad Atendida] = @paciente, [Entidad Que Atendio] = @profesional
--   WHERE [Id CompromisoVI] = @idCita
--   DELETE FROM dbo.CompromisoVII WHERE [Id CompromisoVI] = @idCita
--   INSERT INTO dbo.CompromisoVII ([Id CompromisoVI], [Código Objeto]) VALUES (...)
--
-- Cambio de estado (PATCH /agenda/citas/:id/estado). Catálogo dbo.Estado:
--   58 Vigente, 59 Asistió, 60-63/64/71 canceladas, 65 Confirmado, 66 En espera.
--   UPDATE dbo.CompromisoVI SET [Id Estado] = @idEstado, [DocumentoCambioCita] = @usuario
--   WHERE [Id CompromisoVI] = @idCita
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta AgendaCitas]
AS
SELECT c.[Id CompromisoVI] AS IdCita,
       c.[Fecha Inicio CompromisoVI] AS Fecha,
       c.[Hora Inicio CompromisoVI] AS HoraInicio,
       FORMAT(c.[Hora Inicio CompromisoVI], 'HH:mm') AS Hora,
       c.[Hora Fin CompromisoVI] AS HoraFinDt,
       FORMAT(c.[Hora Fin CompromisoVI], 'HH:mm') AS HoraFin,
       c.[Id Estado] AS IdEstado,
       c.[Id Tipo Compromiso] AS IdTipoCompromiso,
       tc.[Tipo Compromiso] AS TipoCompromiso,
       TRY_CAST(tc.[Descripción Tipo Compromiso] AS int) AS ColorTipo,
       LTRIM(RTRIM(c.[Entidad Atendida])) AS DocumentoPaciente,
       pac.[Nombre Completo Entidad] AS NombrePaciente,
       pii.[Teléfono Celular EntidadII] AS TelefonoPaciente,
       LTRIM(RTRIM(c.[Entidad Responsable])) AS DocumentoProfesional,
       ISNULL(
         NULLIF(LTRIM(RTRIM(pro.[Observaciones Entidad])), N''),
         LTRIM(RTRIM(pro.[Nombre Completo Entidad]))
       ) AS NombreProfesional,
       c.[Descripción CompromisoIV] AS Motivo,
       est.Estado AS Estado,
       LTRIM(RTRIM(c.[Documento Empresa])) AS DocumentoEmpresa
FROM dbo.CompromisoVI AS c
LEFT JOIN dbo.Entidad AS pac
  ON LTRIM(RTRIM(c.[Entidad Atendida])) = LTRIM(RTRIM(pac.[Documento Entidad]))
LEFT JOIN dbo.EntidadII AS pii
  ON LTRIM(RTRIM(c.[Entidad Atendida])) = LTRIM(RTRIM(pii.[Documento Entidad]))
LEFT JOIN dbo.Entidad AS pro
  ON LTRIM(RTRIM(c.[Entidad Responsable])) = LTRIM(RTRIM(pro.[Documento Entidad]))
LEFT JOIN dbo.Estado AS est
  ON c.[Id Estado] = est.[Id Estado]
LEFT JOIN dbo.[Tipo Compromiso] AS tc
  ON c.[Id Tipo Compromiso] = tc.[Id Tipo Compromiso];
GO

-- =============================================================================
-- Lite Cnsta AgendaProfesional
-- Función 17 = Profesional.
-- Usado por: GET /api/v1/agenda/profesionales
--
-- Nest:
--   SELECT DocumentoProfesional, NombreProfesional
--   FROM dbo.[Lite Cnsta AgendaProfesional]
--   ORDER BY NombreProfesional
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta AgendaProfesional]
AS
SELECT DISTINCT Ent.[Documento Entidad] AS DocumentoProfesional,
       Ent.[Nombre Completo Entidad] AS NombreProfesional
FROM Entidad AS Ent
INNER JOIN [Función Por Entidad] AS FunEnt
  ON Ent.[Documento Entidad] = FunEnt.[Documento Entidad]
WHERE FunEnt.[Id Función] = 17
  AND (Ent.[Nombre Completo Entidad] LIKE '%[^ ]%');
GO

-- =============================================================================
-- Lite Cnsta AgendaTipoCompromiso
-- Color OLE/BGR en [Descripción Tipo Compromiso] (p. ej. 65535 = amarillo).
-- Front: R = n & 255, G = (n >> 8) & 255, B = (n >> 16) & 255.
-- Usado por: GET /api/v1/agenda/tipos-compromiso
--
-- Nest:
--   SELECT IdTipoCompromiso, TipoCompromiso, ColorTipo
--   FROM dbo.[Lite Cnsta AgendaTipoCompromiso]
--   ORDER BY IdTipoCompromiso
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta AgendaTipoCompromiso]
AS
SELECT [Id Tipo Compromiso] AS IdTipoCompromiso,
       [Tipo Compromiso] AS TipoCompromiso,
       TRY_CAST([Descripción Tipo Compromiso] AS int) AS ColorTipo
FROM dbo.[Tipo Compromiso];
GO

-- =============================================================================
-- Lite Cnsta AgendaProcedimientos
-- Catálogo dbo.Objeto. Tiempo en [Duración Aproximada Objeto] (minutos).
-- Usado por: GET /api/v1/agenda/procedimientos?q=
--
-- Nest (AgendaService.listProcedimientos): TOP 40 en el SELECT, no en la vista.
--   SELECT TOP 40 CodigoObjeto, DescripcionObjeto, TiempoMinutos, UnidadTiempo
--   FROM dbo.[Lite Cnsta AgendaProcedimientos]
--   WHERE (@q vacío) OR Código/Descripción LIKE '%' + @q + '%'
--   ORDER BY CodigoObjeto
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta AgendaProcedimientos]
AS
SELECT o.[Código Objeto] AS CodigoObjeto,
       o.[Descripción Objeto] AS DescripcionObjeto,
       ISNULL(o.[Duración Aproximada Objeto], 0) AS TiempoMinutos,
       ut.[Unidad Tiempo] AS UnidadTiempo
FROM dbo.Objeto AS o
LEFT JOIN dbo.[Unidad Tiempo] AS ut
  ON o.[Id Unidad Tiempo] = ut.[Id Unidad Tiempo]
WHERE o.[Id Estado] = 1;
GO

-- =============================================================================
-- Lite Cnsta AgendaCitaProcedimientos
-- Líneas dbo.CompromisoVII (Código Objeto por Id CompromisoVI).
-- Usado por: GET /api/v1/agenda/citas (detalle de cada cita)
--
-- Nest:
--   SELECT IdCita, CodigoObjeto, TiempoMinutos, UnidadTiempo, DescripcionObjeto
--   FROM dbo.[Lite Cnsta AgendaCitaProcedimientos]
--   WHERE IdCita IN (...)
--
-- Alta de líneas (POST /agenda/citas) tras INSERT CompromisoVI:
--   INSERT INTO dbo.CompromisoVII ([Id CompromisoVI], [Código Objeto])
--   VALUES (@idCita, @codigoObjeto)
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta AgendaCitaProcedimientos]
AS
SELECT v.[Id CompromisoVI] AS IdCita,
       v.[Código Objeto] AS CodigoObjeto,
       ISNULL(o.[Duración Aproximada Objeto], 0) AS TiempoMinutos,
       ut.[Unidad Tiempo] AS UnidadTiempo,
       o.[Descripción Objeto] AS DescripcionObjeto
FROM dbo.CompromisoVII AS v
LEFT JOIN dbo.Objeto AS o
  ON LTRIM(RTRIM(v.[Código Objeto])) = LTRIM(RTRIM(o.[Código Objeto]))
LEFT JOIN dbo.[Unidad Tiempo] AS ut
  ON o.[Id Unidad Tiempo] = ut.[Id Unidad Tiempo];
GO

-- =============================================================================
-- Lite Cnsta AgendaPrimaria
-- Horario del día de la entidad primaria (consultorio o profesional dueño del
-- rango). Compromiso = plantilla (Fecha Inicial/Final, Documento Entidad,
-- Tipo Entidad: 1 = espacio/consultorio función 26; 2 = profesional función 17).
-- CompromisoIV = horas materializadas de esa primaria en una fecha.
-- Estado 7 = activo. Nombre = Observaciones Entidad, si vacío Nombre Completo.
-- Usado por: GET /api/v1/agenda/espacios?fecha=yyyy-MM-dd&documentoEmpresa=
--
-- Nest (AgendaService.listEspaciosDelDia):
--   SELECT IdPrimaria, Fecha, HoraInicio, HoraFin,
--          DocumentoPrimaria, NombrePrimaria, TipoEntidad
--   FROM dbo.[Lite Cnsta AgendaPrimaria]
--   WHERE Fecha >= CONVERT(datetime, @0, 120)
--     AND Fecha < CONVERT(datetime, @1, 120)
--     AND LTRIM(RTRIM(ISNULL(DocumentoEmpresa, N''))) = LTRIM(RTRIM(@2))
--   ORDER BY NombrePrimaria, HoraInicio, IdPrimaria
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta AgendaPrimaria]
AS
SELECT iv.[Id CompromisoIV] AS IdPrimaria,
       iv.[Fecha CompromisoIV] AS Fecha,
       FORMAT(iv.[Hora Inicio CompromisoIV], 'HH:mm') AS HoraInicio,
       FORMAT(iv.[Hora Fin CompromisoIV], 'HH:mm') AS HoraFin,
       LTRIM(RTRIM(c.[Documento Entidad])) AS DocumentoPrimaria,
       ISNULL(
         NULLIF(LTRIM(RTRIM(e.[Observaciones Entidad])), N''),
         LTRIM(RTRIM(e.[Nombre Completo Entidad]))
       ) AS NombrePrimaria,
       c.[Tipo Entidad] AS TipoEntidad,
       LTRIM(RTRIM(c.[Documento Empresa])) AS DocumentoEmpresa
FROM dbo.CompromisoIV AS iv
INNER JOIN dbo.Compromiso AS c
  ON iv.[Id Compromiso] = c.[Id Compromiso]
LEFT JOIN dbo.Entidad AS e
  ON LTRIM(RTRIM(c.[Documento Entidad])) = LTRIM(RTRIM(e.[Documento Entidad]))
WHERE ISNULL(iv.[Id Estado], 0) = 7
  AND ISNULL(c.[Id Estado], 0) = 7;
GO

-- =============================================================================
-- Lite Cnsta AgendaSecundaria
-- Horario del día de la secundaria enlazada a una primaria
-- (CompromisoV.[Documento Entidad Primaria]). Id Compromiso → quien ocupa el
-- espacio. Estado 7. Nombre = Observaciones Entidad, si vacío Nombre Completo.
-- Usado por: GET /api/v1/agenda/espacios (anidadas en cada primaria).
-- POST/PATCH: la cita debe caer dentro de un rango de esta vista.
--
-- Nest:
--   SELECT IdSecundaria, Fecha, HoraInicio, HoraFin,
--          DocumentoPrimaria, NombrePrimaria,
--          DocumentoSecundaria, NombreSecundaria
--   FROM dbo.[Lite Cnsta AgendaSecundaria]
--   WHERE Fecha >= CONVERT(datetime, @0, 120)
--     AND Fecha < CONVERT(datetime, @1, 120)
--     AND LTRIM(RTRIM(ISNULL(DocumentoEmpresa, N''))) = LTRIM(RTRIM(@2))
--   ORDER BY NombrePrimaria, HoraInicio, IdSecundaria
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta AgendaSecundaria]
AS
SELECT v.[Id CompromisoV] AS IdSecundaria,
       v.[Fecha CompromisoV] AS Fecha,
       FORMAT(v.[Hora Inicio CompromisoV], 'HH:mm') AS HoraInicio,
       FORMAT(v.[Hora Fin CompromisoV], 'HH:mm') AS HoraFin,
       LTRIM(RTRIM(v.[Documento Entidad Primaria])) AS DocumentoPrimaria,
       ISNULL(
         NULLIF(LTRIM(RTRIM(ep.[Observaciones Entidad])), N''),
         LTRIM(RTRIM(ep.[Nombre Completo Entidad]))
       ) AS NombrePrimaria,
       LTRIM(RTRIM(c.[Documento Entidad])) AS DocumentoSecundaria,
       ISNULL(
         NULLIF(LTRIM(RTRIM(es.[Observaciones Entidad])), N''),
         LTRIM(RTRIM(es.[Nombre Completo Entidad]))
       ) AS NombreSecundaria,
       LTRIM(RTRIM(c.[Documento Empresa])) AS DocumentoEmpresa
FROM dbo.CompromisoV AS v
INNER JOIN dbo.Compromiso AS c
  ON v.[Id Compromiso] = c.[Id Compromiso]
LEFT JOIN dbo.Entidad AS es
  ON LTRIM(RTRIM(c.[Documento Entidad])) = LTRIM(RTRIM(es.[Documento Entidad]))
LEFT JOIN dbo.Entidad AS ep
  ON LTRIM(RTRIM(v.[Documento Entidad Primaria])) = LTRIM(RTRIM(ep.[Documento Entidad]))
WHERE ISNULL(v.[Id Estado], 0) = 7
  AND ISNULL(c.[Id Estado], 0) = 7;
GO

-- =============================================================================
-- Lite Cnsta PresupuestoTratamiento
-- Catálogo dbo.Tratamiento por sede. Estado 7 = Activado.
-- Usado por: GET /api/v1/facturacion/tratamientos?documentoEmpresa=
--
-- Nest:
--   SELECT IdTratamiento, CodigoTratamiento, DescripcionTratamiento, IdSubcapitulo
--   FROM dbo.[Lite Cnsta PresupuestoTratamiento]
--   WHERE DocumentoEmpresa = @0
--   ORDER BY DescripcionTratamiento
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta PresupuestoTratamiento]
AS
SELECT t.[Id Tratamiento] AS IdTratamiento,
       t.[Código Tratamiento] AS CodigoTratamiento,
       t.[Descripción Tratamiento] AS DescripcionTratamiento,
       t.[Id Subcapítulo] AS IdSubcapitulo,
       LTRIM(RTRIM(t.[Documento Empresa])) AS DocumentoEmpresa
FROM dbo.Tratamiento AS t
WHERE ISNULL(t.[Id Estado], 0) = 7;
GO

-- =============================================================================
-- Lite Cnsta PresupuestoTipoTarifa
-- dbo.[Tipo Tarifa] por sede. Id Estado Tarifas 7 = Activado.
-- Usado por: GET /api/v1/facturacion/tarifas?documentoEmpresa=
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta PresupuestoTipoTarifa]
AS
SELECT tt.[Id Tipo Tarifa] AS IdTipoTarifa,
       ISNULL(
         NULLIF(LTRIM(RTRIM(tt.[Descripción Tipo Tarifa])), N''),
         ISNULL(LTRIM(RTRIM(tt.[Tipo Tarifa])), N'')
       ) AS NombreTarifa,
       LTRIM(RTRIM(tt.[Documento Empresa])) AS DocumentoEmpresa
FROM dbo.[Tipo Tarifa] AS tt
WHERE ISNULL(tt.[Id Estado Tarifas], 0) = 7;
GO

-- =============================================================================
-- Lite Cnsta PresupuestoTratamientoItems
-- dbo.[Tratamiento Items] + dbo.Objeto (nombres).
-- Usado por: GET /api/v1/facturacion/tratamientos/:id/items
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta PresupuestoTratamientoItems]
AS
SELECT i.[Id Tratamiento] AS IdTratamiento,
       LTRIM(RTRIM(t.[Documento Empresa])) AS DocumentoEmpresa,
       LTRIM(RTRIM(i.[Código Objeto])) AS CodigoObjeto,
       o.[Descripción Objeto] AS DescripcionObjeto,
       i.[Orden Tratamiento Items] AS Orden
FROM dbo.[Tratamiento Items] AS i
INNER JOIN dbo.Tratamiento AS t
  ON i.[Id Tratamiento] = t.[Id Tratamiento]
LEFT JOIN dbo.Objeto AS o
  ON LTRIM(RTRIM(i.[Código Objeto])) = LTRIM(RTRIM(o.[Código Objeto]));
GO

-- =============================================================================
-- Lite Cnsta PresupuestoPrecioVenta
-- dbo.[Precio de Venta] por objeto + empresa + tipo tarifa.
-- JOIN en Nest con items (IdTipoTarifa de la fila).
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta PresupuestoPrecioVenta]
AS
SELECT LTRIM(RTRIM(pv.[Código Objeto])) AS CodigoObjeto,
       LTRIM(RTRIM(pv.[Documento Empresa])) AS DocumentoEmpresa,
       pv.[Id Tipo Tarifa] AS IdTipoTarifa,
       ISNULL(pv.[Precio de Venta], 0) AS Precio,
       ISNULL(iva.[Descripción Iva], 0) AS IvaPct,
       ISNULL(pv.[Descuento por defecto Precio de Venta], 0) AS DescPct
FROM dbo.[Precio de Venta] AS pv
LEFT JOIN dbo.Iva AS iva
  ON pv.[Id Iva] = iva.[Id Iva];
GO

-- =============================================================================
-- Lite Cnsta PresupuestoProfesionalTratamiento
-- Especialidad (Id Subcapítulo) + Empresa Por Entidad (documento catálogo).
-- Usado por: GET /api/v1/facturacion/tratamientos/:id/profesionales
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta PresupuestoProfesionalTratamiento]
AS
SELECT DISTINCT
       t.[Id Tratamiento] AS IdTratamiento,
       t.[Id Subcapítulo] AS IdSubcapitulo,
       LTRIM(RTRIM(epe.[Documento Empresa])) AS DocumentoEmpresa,
       LTRIM(RTRIM(e.[Documento Entidad])) AS DocumentoProfesional,
       LTRIM(RTRIM(ent.[Nombre Completo Entidad])) AS NombreProfesional
FROM dbo.Tratamiento AS t
INNER JOIN dbo.[Especialidad Contratada Por Entidad] AS e
  ON t.[Id Subcapítulo] = e.[Id Subcapítulo]
INNER JOIN dbo.[Empresa Por Entidad] AS epe
  ON LTRIM(RTRIM(e.[Documento Entidad])) = LTRIM(RTRIM(epe.[Documento Entidad]))
INNER JOIN dbo.Entidad AS ent
  ON LTRIM(RTRIM(e.[Documento Entidad])) = LTRIM(RTRIM(ent.[Documento Entidad]));
GO

-- =============================================================================
-- Lite Cnsta PresupuestoNro
-- Consecutivo [Nro Plan de Tratamiento] por empresa/sede.
-- Nest: MAX(Nro) + 1 WHERE DocumentoEmpresa o DocumentoSede = @empresa
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta PresupuestoNro]
AS
SELECT LTRIM(RTRIM(p.[Documento Empresa])) AS DocumentoEmpresa,
       LTRIM(RTRIM(p.[Documento Sede])) AS DocumentoSede,
       TRY_CAST(p.[Nro Plan de Tratamiento] AS int) AS Nro
FROM dbo.[Plan de Tratamiento] AS p;
GO

-- =============================================================================
-- Lite Cnsta OdontogramaHistorial
-- Historial de fotos del odontograma del paciente.
-- Solo Id Tipo Foto = 2 (Odontograma). El nombre de archivo es el de la
-- columna, sin ruta.
-- Usado por: GET historial del odontograma
--
-- Nest (OdontogramaService.listar):
--   SELECT [Id Evaluación Entidad Odontograma],
--          [Fecha Evaluación Entidad Odontograma],
--          [Nombre Archivo Evaluación Entidad Odontograma],
--          [Id Tipo Foto]
--   FROM dbo.[Lite Cnsta OdontogramaHistorial]
--   WHERE [Documento Entidad] = @0
--   ORDER BY [Id Evaluación Entidad Odontograma] DESC
--
-- El alta no está aquí: sigue llamando a
-- dbo.[PA Evaluación Entidad Odontograma Insertar], opción Todos.
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta OdontogramaHistorial]
AS
SELECT o.[Id Evaluación Entidad Odontograma],
       o.[Documento Entidad],
       o.[Fecha Evaluación Entidad Odontograma],
       o.[Nombre Archivo Evaluación Entidad Odontograma],
       o.[Id Tipo Foto]
FROM dbo.[Evaluación Entidad Odontograma] AS o
WHERE o.[Id Tipo Foto] = 2;
GO

-- =============================================================================
-- Lite Cnsta OdontogramaFotoVigente
-- Una fila por Documento Entidad: la de mayor Id Evaluación Entidad
-- Odontograma con Id Tipo Foto = 2. El nombre de archivo es solo el nombre.
-- Usado por: GET estado vigente del odontograma
--
-- Nest (OdontogramaService, foto vigente):
--   SELECT TOP 1 [Nombre Archivo Evaluación Entidad Odontograma]
--   FROM dbo.[Lite Cnsta OdontogramaFotoVigente]
--   WHERE [Documento Entidad] = @0
-- =============================================================================
CREATE OR ALTER VIEW dbo.[Lite Cnsta OdontogramaFotoVigente]
AS
SELECT o.[Id Evaluación Entidad Odontograma],
       o.[Documento Entidad],
       o.[Fecha Evaluación Entidad Odontograma],
       o.[Nombre Archivo Evaluación Entidad Odontograma],
       o.[Id Tipo Foto]
FROM dbo.[Evaluación Entidad Odontograma] AS o
INNER JOIN (
  SELECT [Documento Entidad],
         MAX([Id Evaluación Entidad Odontograma]) AS [Id Evaluación Entidad Odontograma]
  FROM dbo.[Evaluación Entidad Odontograma]
  WHERE [Id Tipo Foto] = 2
  GROUP BY [Documento Entidad]
) AS vigente
  ON o.[Id Evaluación Entidad Odontograma] = vigente.[Id Evaluación Entidad Odontograma]
WHERE o.[Id Tipo Foto] = 2;
GO

