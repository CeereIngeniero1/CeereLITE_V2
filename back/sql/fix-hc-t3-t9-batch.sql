/*
  CeereLITE — mantenimiento: alinear T3/T9 en Diagnóstico Específico

  NO es un trigger. No corre al guardar en CeereSio.

  Uso
  ---
  1) Cerrar CeereSio en la clínica (evitar UPDATE concurrente).
  2) Ejecutar en SSMS.
  3) Revisar el SELECT de preview; si OK, descomentar el UPDATE.

  Corrige formatos (Id Tipo de Evaluación = 4) donde el payload trae
  |T3| / |T9| distintos de Edad / Fecha Nacimiento de la misma fila.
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

;WITH src AS (
  SELECT
    eve.[Id Evaluación Entidad] AS IdEval,
    eve.[Diagnóstico Específico Evaluación Entidad] AS Payload,
    CAST(
      COALESCE(
        eve.[Edad Entidad Evaluación Entidad],
        CASE
          WHEN eve.[Fecha Nacimiento] IS NULL THEN NULL
          ELSE
            DATEDIFF(YEAR, eve.[Fecha Nacimiento], GETDATE())
            - CASE
                WHEN DATEADD(
                       YEAR,
                       DATEDIFF(YEAR, eve.[Fecha Nacimiento], GETDATE()),
                       eve.[Fecha Nacimiento]
                     ) > CAST(GETDATE() AS date)
                THEN 1
                ELSE 0
              END
        END
      ) AS nvarchar(20)
    ) AS EdadTxt,
    CASE
      WHEN eve.[Fecha Nacimiento] IS NULL THEN NULL
      ELSE CONVERT(nvarchar(10), eve.[Fecha Nacimiento], 103)
    END AS FnacTxt
  FROM dbo.[Evaluación Entidad] AS eve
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
    EdadTxt,
    FnacTxt
  FROM src
),
fixed2 AS (
  SELECT
    IdEval,
    PayloadOriginal,
    EdadTxt,
    FnacTxt,
    CASE
      WHEN FnacTxt IS NOT NULL AND CHARINDEX(N'|T9|', PayloadMid) > 0
        THEN dbo.[Lite Hc Replace Token](PayloadMid, N'T9', FnacTxt)
      ELSE PayloadMid
    END AS PayloadNuevo
  FROM fixed
)
SELECT TOP 50
  IdEval,
  EdadTxt,
  FnacTxt,
  CASE WHEN PayloadNuevo <> PayloadOriginal THEN 1 ELSE 0 END AS HayCambio
INTO #LiteHcBatchPreview
FROM fixed2
WHERE PayloadNuevo <> PayloadOriginal;

SELECT * FROM #LiteHcBatchPreview ORDER BY IdEval DESC;
PRINT N'Preview listo. Si está bien, descomentar el bloque UPDATE más abajo.';
GO

/*
BEGIN TRY
  ALTER TABLE dbo.[Evaluación Entidad] DISABLE TRIGGER ALL;

  ;WITH src AS (
    SELECT
      eve.[Id Evaluación Entidad] AS IdEval,
      eve.[Diagnóstico Específico Evaluación Entidad] AS Payload,
      CAST(
        COALESCE(
          eve.[Edad Entidad Evaluación Entidad],
          CASE
            WHEN eve.[Fecha Nacimiento] IS NULL THEN NULL
            ELSE
              DATEDIFF(YEAR, eve.[Fecha Nacimiento], GETDATE())
              - CASE
                  WHEN DATEADD(
                         YEAR,
                         DATEDIFF(YEAR, eve.[Fecha Nacimiento], GETDATE()),
                         eve.[Fecha Nacimiento]
                       ) > CAST(GETDATE() AS date)
                  THEN 1
                  ELSE 0
                END
          END
        ) AS nvarchar(20)
      ) AS EdadTxt,
      CASE
        WHEN eve.[Fecha Nacimiento] IS NULL THEN NULL
        ELSE CONVERT(nvarchar(10), eve.[Fecha Nacimiento], 103)
      END AS FnacTxt
    FROM dbo.[Evaluación Entidad] AS eve
    WHERE eve.[Id Tipo de Evaluación] = 4
      AND NULLIF(LTRIM(RTRIM(eve.[Diagnóstico Específico Evaluación Entidad])), N'') IS NOT NULL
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
  INNER JOIN fixed2 AS f ON eve.[Id Evaluación Entidad] = f.IdEval
  WHERE f.PayloadNuevo <> f.PayloadOriginal;

  ALTER TABLE dbo.[Evaluación Entidad] ENABLE TRIGGER ALL;
  PRINT N'OK: payloads T3/T9 actualizados.';
END TRY
BEGIN CATCH
  BEGIN TRY
    ALTER TABLE dbo.[Evaluación Entidad] ENABLE TRIGGER ALL;
  END TRY
  BEGIN CATCH
  END CATCH;
  THROW;
END CATCH;
*/
GO
