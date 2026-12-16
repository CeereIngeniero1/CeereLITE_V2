# Odontograma — historia clínica

El dibujo vive en Historias clínicas, **Otras opciones → Odontograma**. Es del paciente con la HC abierta. No depende de la evolución seleccionada. En esa vista se oculta la columna Evoluciones previas; en la nota clínica esa columna sigue.

El prototipo de origen es `Pruebas de concepto\Odontograma`. De ahí salen las 52 piezas FDI, las caras, los hallazgos y los índices COP y ceo. COP y ceo se calculan en pantalla y no se guardan. No se porta la barra de pacientes de prueba ni el `localStorage`.

## Pantalla

Franja superior, una sola fila:

- A la izquierda, el historial en horizontal (fechas, scroll si hay muchas).
- A la derecha, **Guardar odontograma**.

Debajo, el dibujo a ancho completo. Hallazgos y COP/ceo van en dos recuadros del mismo ancho y del mismo alto. Una fecha del historial abre la foto en un recuadro, solo consulta: no carga ese estado al editor. El JPG de Guardar sale solo del dibujo, sin la franja ni el botón.

Cada clic en un diente cambia el dibujo en memoria. Guardar es el que crea la versión.

## Disco

Carpeta `C:\CeereSio\Foto Tratamiento`, variable `FOTO_TRATAMIENTO_PATH` en `back/.env`.

Cada guardado escribe dos archivos con el mismo nombre base:

- `{documento}-{yyyyMMddHHmmss}.jpg` — la foto del historial.
- `{documento}-{yyyyMMddHHmmss}.json` — piezas y hallazgos, para seguir editando.

El nombre del JPG cabe en 50 caracteres. No se usa solo `{documento}.jpg`: pisaría las fotos anteriores.

Al abrir se lee el JSON de la foto vigente. Si hay JPG y no hay JSON, el dibujo abre en blanco y el historial igual muestra la foto.

## Base

Tabla `dbo.[Evaluación Entidad Odontograma]`. El odontograma cuelga de `Documento Entidad`, no de la evaluación. `Id Tipo Foto = 2` (Odontograma). El control de placa es el tipo 3 y no se mezcla.

En la tabla solo se guarda el nombre del archivo, no la ruta ni el dibujo. El alta llama a `PA Evaluación Entidad Odontograma Insertar` (opción `Todos`). Ese procedimiento no se redefinió. Diagnóstico general vacío. Estado 7 (Activado). Estado de imagen e imagen en 1 (Sin Asignar). Inicial en 0.

Lecturas, en `back/sql/instalar-actualizar.sql`:

- `dbo.[Lite Cnsta OdontogramaHistorial]` — fotos del paciente, solo tipo 2.
- `dbo.[Lite Cnsta OdontogramaFotoVigente]` — la de mayor id de ese paciente y tipo 2.

En otra clínica hay que volver a ejecutar ese script. El API no lo corre solo.

## API

Bajo `/api/v1/evolucion`, con JWT. El paciente es el de la ruta; el usuario es el de la sesión; la empresa es la de la pantalla.

| Método | Ruta | Uso |
|---|---|---|
| GET | `paciente/:documento/odontograma` | Último dibujo editable |
| GET | `paciente/:documento/odontograma/historial` | Fechas del historial, tipo 2 |
| GET | `paciente/:documento/odontograma/:id/imagen` | JPG de esa fila, solo si es de ese paciente |
| POST | `paciente/:documento/odontograma` | JPG + JSON del chart + documento de empresa |

## Pasos

1. Montar el dibujo del prototipo en el panel de la HC y ocultar Evoluciones previas en esa vista.
2. Guardar la foto en `Foto Tratamiento` y el estado editable en el JSON de al lado.
3. Insertar la fila con `PA Evaluación Entidad Odontograma Insertar`, tipo de foto 2.
4. Leer el historial y la foto vigente desde `Lite Cnsta OdontogramaHistorial` y `Lite Cnsta OdontogramaFotoVigente` en `instalar-actualizar.sql`.
5. Pasar el historial a la franja superior y Guardar a la derecha, y subir el tamaño de las piezas para que el dibujo use el ancho liberado.

## Pendiente

- Control de placa (tipo 3).
- Clasificar la foto como Inicial, Progresiva o Final (`Id Estado Imagen`). Hoy queda Sin Asignar.
- Texto de diagnóstico general. La columna existe; esta pantalla no lo pide.
