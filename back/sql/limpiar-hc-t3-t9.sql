/*
  CeereLITE — limpieza total de lo hecho para T3/T9 en BD

  Elimina:
  - Trigger trg_EvaluacionEntidad_CorregirT3T9
  - Función dbo.[Lite Hc Replace Token]

  Ejecutar primero. Luego, si quieren probar el enfoque nuevo:
  trigger-hc-corregir-edad-fnac-t3-t9.sql
*/

SET NOCOUNT ON;
GO

IF OBJECT_ID(N'dbo.trg_EvaluacionEntidad_CorregirT3T9', N'TR') IS NOT NULL
BEGIN
  DROP TRIGGER dbo.trg_EvaluacionEntidad_CorregirT3T9;
  PRINT N'OK: DROP trg_EvaluacionEntidad_CorregirT3T9';
END
ELSE
  PRINT N'(no existía trg_EvaluacionEntidad_CorregirT3T9)';
GO

IF OBJECT_ID(N'dbo.[Lite Hc Replace Token]', N'FN') IS NOT NULL
BEGIN
  DROP FUNCTION dbo.[Lite Hc Replace Token];
  PRINT N'OK: DROP [Lite Hc Replace Token]';
END
ELSE
  PRINT N'(no existía [Lite Hc Replace Token])';
GO

PRINT N'Limpieza T3/T9 en BD terminada.';
GO
