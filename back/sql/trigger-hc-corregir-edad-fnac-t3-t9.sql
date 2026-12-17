/*
  CeereLITE / CeereSio — T3/T9 en formatos (INSERT + UPDATE)

  Antes: limpiar-hc-t3-t9.sql (si había versión vieja).

  Por qué también INSERT
  ----------------------
  CeereSio al “guardar/actualizar” una HC casi nunca hace UPDATE:
  borra y crea otra fila (INSERT con Id nuevo). Un trigger SOLO UPDATE
  no se dispara al Guardar → la edad del formato se queda vieja (ej. 34).

  Comportamiento
  --------------
  AFTER INSERT, UPDATE en Evaluación Entidad.
  Si entra/toca al menos un formato (Id Tipo de Evaluación = 4):
    1) Documento Entidad del paciente.
    2) TODAS las evaluaciones tipo 4 de ese paciente.
    3) Reescribe |T3| y |T9| en Diagnóstico Específico.

  Edad (T3): fnac de ESA fila vs fecha de ESA evaluación (no “hoy”).
  T9: fecha nacimiento de esa fila, dd/MM/yyyy.

  Riesgo: el UPDATE masivo puede pelear con Rips de CeereSio.
  Si falla → limpiar-hc-t3-t9.sql de inmediato.
*/

SET NOCOUNT ON;
GO

CREATE OR ALTER FUNCTION dbo.[Lite Hc Replace Token]
(
  @payload nvarchar(max),
  @token   nvarchar(20),
  @newValue nvarchar(200)
)
RETURNS nvarchar(max)
AS
BEGIN
  IF @payload IS NULL OR LTRIM(RTRIM(ISNULL(@token, N''))) = N''
    RETURN @payload;

  DECLARE @needle nvarchar(40) = N'|' + LTRIM(RTRIM(@token)) + N'|';
  DECLARE @pos int = CHARINDEX(@needle, @payload);
  IF @pos <= 0
    RETURN @payload;

  DECLARE @afterName int = @pos + LEN(@needle);
  DECLARE @pipeValueEnd int = CHARINDEX(N'|', @payload, @afterName);
  IF @pipeValueEnd <= 0
    RETURN @payload;

  RETURN STUFF(
    @payload,
    @afterName,
    @pipeValueEnd - @afterName,
    ISNULL(@newValue, N'')
  );
END;
GO

IF OBJECT_ID(N'dbo.trg_EvaluacionEntidad_CorregirT3T9', N'TR') IS NOT NULL
  DROP TRIGGER dbo.trg_EvaluacionEntidad_CorregirT3T9;
GO

CREATE TRIGGER dbo.trg_EvaluacionEntidad_CorregirT3T9
ON dbo.[Evaluación Entidad]
AFTER INSERT, UPDATE
AS
BEGIN
  SET NOCOUNT ON;

  /* Evitar reentrada cuando este mismo trigger hace UPDATE */
  IF TRIGGER_NESTLEVEL() > 1
    RETURN;

  /* Solo si entre lo insertado/actualizado hay al menos un formato HC */
  IF NOT EXISTS (
    SELECT 1
    FROM inserted AS i
    WHERE i.[Id Tipo de Evaluación] = 4
      AND NULLIF(LTRIM(RTRIM(i.[Documento Entidad])), N'') IS NOT NULL
  )
    RETURN;

  ;WITH pacientes AS (
    SELECT DISTINCT LTRIM(RTRIM(i.[Documento Entidad])) AS DocumentoEntidad
    FROM inserted AS i
    WHERE i.[Id Tipo de Evaluación] = 4
      AND NULLIF(LTRIM(RTRIM(i.[Documento Entidad])), N'') IS NOT NULL
  ),
  src AS (
    SELECT
      eve.[Id Evaluación Entidad] AS IdEval,
      eve.[Diagnóstico Específico Evaluación Entidad] AS Payload,
      /* Edad a la fecha de ESA evaluación (no hoy) */
      CAST(
        CASE
          WHEN eve.[Fecha Nacimiento] IS NULL
            OR eve.[Fecha Evaluación Entidad] IS NULL
            THEN NULL
          ELSE
            DATEDIFF(
              YEAR,
              CAST(eve.[Fecha Nacimiento] AS date),
              CAST(eve.[Fecha Evaluación Entidad] AS date)
            )
            - CASE
                WHEN DATEADD(
                       YEAR,
                       DATEDIFF(
                         YEAR,
                         CAST(eve.[Fecha Nacimiento] AS date),
                         CAST(eve.[Fecha Evaluación Entidad] AS date)
                       ),
                       CAST(eve.[Fecha Nacimiento] AS date)
                     ) > CAST(eve.[Fecha Evaluación Entidad] AS date)
                THEN 1
                ELSE 0
              END
        END AS nvarchar(20)
      ) AS EdadTxt,
      CASE
        WHEN eve.[Fecha Nacimiento] IS NULL THEN NULL
        ELSE CONVERT(nvarchar(10), eve.[Fecha Nacimiento], 103)
      END AS FnacTxt
    FROM dbo.[Evaluación Entidad] AS eve
    INNER JOIN pacientes AS p
      ON LTRIM(RTRIM(eve.[Documento Entidad])) = p.DocumentoEntidad
    WHERE eve.[Id Tipo de Evaluación] = 4
      AND NULLIF(LTRIM(RTRIM(eve.[Diagnóstico Específico Evaluación Entidad])), N'') IS NOT NULL
      AND (
           CHARINDEX(N'|T3|', eve.[Diagnóstico Específico Evaluación Entidad]) > 0
        OR CHARINDEX(N'|T9|', eve.[Diagnóstico Específico Evaluación Entidad]) > 0
      )
  ),
  fixed AS (
    SELECT
      IdEval,
      Payload AS PayloadOriginal,
      CASE
        WHEN EdadTxt IS NOT NULL AND CHARINDEX(N'|T3|', Payload) > 0
          THEN dbo.[Lite Hc Replace Token](Payload, N'T3', EdadTxt)
        ELSE Payload
      END AS PayloadMid,
      FnacTxt
    FROM src
  ),
  fixed2 AS (
    SELECT
      IdEval,
      PayloadOriginal,
      CASE
        WHEN FnacTxt IS NOT NULL AND CHARINDEX(N'|T9|', PayloadMid) > 0
          THEN dbo.[Lite Hc Replace Token](PayloadMid, N'T9', FnacTxt)
        ELSE PayloadMid
      END AS PayloadNuevo
    FROM fixed
  )
  UPDATE eve
  SET [Diagnóstico Específico Evaluación Entidad] = f.PayloadNuevo
  FROM dbo.[Evaluación Entidad] AS eve
  INNER JOIN fixed2 AS f
    ON eve.[Id Evaluación Entidad] = f.IdEval
  WHERE f.PayloadNuevo IS NOT NULL
    AND f.PayloadNuevo <> f.PayloadOriginal;
END;
GO

PRINT N'OK: trg_EvaluacionEntidad_CorregirT3T9 (AFTER INSERT+UPDATE, edad a fecha de evaluación).';
GO

/*
  Prueba rápida:
  1) Guardar un formato en CeereSio (dispara INSERT aunque parezca “update”).
  2) Revisar:

  SELECT TOP 20
    [Id Evaluación Entidad],
    [Fecha Evaluación Entidad],
    [Fecha Nacimiento],
    [Edad Entidad Evaluación Entidad] AS EdadColumna,
    [Diagnóstico Específico Evaluación Entidad]
  FROM dbo.[Evaluación Entidad]
  WHERE [Documento Entidad] = N'DOCUMENTO_PACIENTE'
    AND [Id Tipo de Evaluación] = 4
  ORDER BY [Id Evaluación Entidad] DESC;

  Si CeereSio se rompe: ejecutar limpiar-hc-t3-t9.sql
*/
