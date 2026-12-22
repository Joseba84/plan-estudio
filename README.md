# Plan de Estudio

Planificador semanal de estudio de **lunes a domingo**, pensado para organizar clases, exámenes, actividades y sesiones de estudio en una cuadrícula horaria clara.

🔗 **App publicada:** https://joseba84.github.io/plan-estudio/

## Qué incluye

- **Horario semanal de lunes a domingo** con navegación por semanas y cuadrícula horaria (08:00–21:00 por defecto; se amplía automáticamente si añades bloques antes o después). La vista **Semana** es la principal; la vista **2 meses** muestra los dos meses siguientes con los exámenes y las sesiones de estudio planificadas, y permite saltar a la semana de cualquier día o sesión.
- **Bloques editables** de cuatro tipos: clase, examen, actividad y estudio. Las **actividades** son eventos que no son de estudio (por ejemplo, entrenamiento, gimnasio o recados): ocupan horario y quedan visibles para conocer tu tiempo disponible real. Haz clic en cualquier hueco para crear uno, o en un bloque para editarlo o eliminarlo.
- **Varios días a la vez:** al programar una clase, actividad o estudio puedes marcar **varios días** en el formulario y el bloque se crea en todos ellos. Al editar un bloque existente se actualiza su día y, si marcas días adicionales, se añaden copias en esos días. Los exámenes siguen usando una fecha concreta.
- **Reserva automática de huecos libres:** elige materia (por ejemplo, Física), días y franja horaria. La app rellena con «Estudiar Física» los huecos libres de al menos 45 minutos, teniendo en cuenta todas las clases, exámenes y actividades (incluidos entrenamientos). Si un día tienes clase particular o entrenamiento, ese hueco no se reserva.
- **Exámenes con fecha obligatoria y cuenta atrás** («Hoy», «Mañana», «En 8 días»…). Puedes indicar las horas de estudio objetivo o dejar que se estimen automáticamente según los días que falten.
- **Plan de estudio por examen:** calcula cuánto tiempo libre tienes antes del examen (franjas de 09:00 a 21:00) y reparte sesiones de 30–60 minutos en esos huecos, evitando clases, actividades, reservas automáticas y otros exámenes. Te dice cuántas horas objetivo hay, cuántas caben, cuándo estudiar y si falta tiempo; las sesiones sugeridas aparecen también en el calendario semanal y en la vista de dos meses.
- **Persistencia por usuario (perfiles locales):** cada perfil guarda su propio plan, exámenes y ajustes en `localStorage`. Puedes crear, cambiar y eliminar perfiles desde la cabecera; los datos de cada perfil quedan separados en este navegador y siguen ahí al recargar o cerrar la página.
- **Compartir plan:** botón «Compartir plan» junto al perfil activo. Genera un enlace autocontenido (el plan viaja comprimido en el hash de la URL, sin backend) que se puede copiar o enviar con la hoja nativa de compartir del móvil. Quien lo abre puede importarlo como **perfil nuevo** o **sustituir su plan actual**.
- **Instalable como app (PWA) en Android e iOS:** incluye `manifest.webmanifest`, iconos, service worker y una sección **«Descargar app»** en la propia web. En Android se instala desde Chrome; en iPhone/iPad desde Safari con «Compartir → Añadir a pantalla de inicio». Funciona sin conexión y se actualiza automáticamente. No requiere tiendas ni genera APK/IPA.
- **Diseño mobile first**: en móvil la vista semanal usa un selector de días y una agenda vertical táctil (sin scroll horizontal), los botones y formularios están adaptados al tacto y la vista de dos meses usa indicadores compactos. En pantallas grandes se muestra la cuadrícula semanal completa. Incluye impresión del horario y opción de restablecer el plan de ejemplo.
- **Sin dependencias ni build:** HTML, CSS y JavaScript estáticos, listos para GitHub Pages.

## Ejemplo inicial

Al abrir la app por primera vez se carga un ejemplo:

- Lunes, 16:00–17:30: **Clase particular**.
- Martes a domingo, 16:00–18:00: **Estudiar Física** reservado automáticamente en los huecos libres, incluido el fin de semana.

Puedes editar o eliminar cualquier bloque y cambiar la reserva automática desde el panel derecho. Haz clic en un bloque punteado para fijarlo como bloque manual.

Los **perfiles nuevos** se crean vacíos: sin bloques de ejemplo y con la reserva automática desactivada. El perfil inicial sí parte del ejemplo para mostrar la app; el botón «Restablecer plan de ejemplo» solo afecta al perfil activo.

### Cómo se calcula el plan de un examen

1. Se toman los días desde hoy hasta el día anterior al examen.
2. Se descuentan las clases, actividades, exámenes, reservas automáticas y sesiones ya asignadas a otros exámenes.
3. Se usan las franjas libres entre las 09:00 y las 21:00, con sesiones de 30 a 60 minutos repartidas entre los días disponibles.
4. Si no indicas horas objetivo, se estiman automáticamente: `mínimo 2 h`, `0,75 h por día restante`, `máximo 8 h`. Puedes fijar otro valor en el formulario del examen.
5. Si hay menos huecos que horas objetivo, el plan muestra solo lo que cabe e indica cuánto falta.

Los exámenes con fecha son eventos de una sola fecha (no se repiten cada semana); las clases, actividades y bloques de estudio sin fecha sí forman parte de la rutina semanal.

## Uso local

No necesita instalación. Basta con servir la carpeta:

```bash
python3 -m http.server 4173
# abre http://localhost:4173
```

## Pruebas

Las pruebas de la lógica (reserva de huecos, validación, estadísticas, exámenes, plan de estudio, fechas y normalización de datos) usan el runner de Node:

```bash
npm test
```

## Estructura

```text
index.html          Estructura de la interfaz
styles.css          Estilos y adaptación responsive mobile first
app.js              Renderizado, interacción, diálogo, persistencia e instalación PWA
logic.js            Lógica pura: validación, huecos, reservas, plan de exámenes y fechas
manifest.webmanifest Configuración de la app instalable
sw.js               Service worker (caché offline y actualización)
icons/              Iconos de la app (Android, iOS y maskable)
tests/              Pruebas unitarias con node:test y flujo E2E
```

## Instalar como app (Android e iOS)

La web es una PWA instalable:

- **Android (Chrome):** pulsa «Instalar en Android» en la sección «Descargar app» o usa el menú `⋮` → «Instalar app» / «Añadir a pantalla de inicio».
- **iPhone / iPad (Safari):** pulsa «Instalar en iPhone/iPad» o abre Compartir → «Añadir a pantalla de inicio».
- Una vez instalada se abre a pantalla completa, funciona sin conexión (el service worker guarda la app en caché) y recibe las actualizaciones al publicar en GitHub Pages.

No genera APK ni IPA: para publicar en Google Play o App Store habría que empaquetarla con Capacitor y contar con las cuentas de desarrollador y la firma correspondiente.

## Compartir un plan

El botón **«Compartir plan»** (junto al perfil activo) genera un enlace con el plan del perfil actual codificado y comprimido en el hash de la URL (`#plan=...`):

- No usa servidor ni base de datos: el plan viaja dentro del propio enlace.
- Se puede copiar al portapapeles o abrir la hoja nativa de compartir del dispositivo (`navigator.share`) si está disponible.
- El enlace incluye el nombre del perfil y el plan (bloques, exámenes y reserva automática); no incluye otros perfiles ni datos de la cuenta.
- Al abrir el enlace, la app muestra una vista previa y permite **crear un perfil nuevo** con ese plan o **sustituir el plan del perfil activo**, previa confirmación.
- Los enlaces inválidos o incompletos se rechazan y limpian el hash de la URL.

## Perfiles y persistencia

La app usa **perfiles locales** para que la persistencia sea por usuario dentro del mismo navegador:

- `plan-estudio-profiles-v1`: lista de perfiles (id, nombre y fecha de creación).
- `plan-estudio-active-profile-v1`: perfil activo.
- `plan-estudio-data-v1:<idPerfil>`: bloques y ajustes de cada perfil, aislados del resto.
- **Migración automática:** si existía el plan antiguo en `plan-estudio-v1`, al actualizar se copia al perfil «Mi plan» y se elimina la clave antigua.
- El botón «Restablecer plan de ejemplo» solo afecta al perfil activo. Eliminar un perfil borra sus datos de este navegador.
- Los perfiles son locales: **no sincronizan entre dispositivos** y **no son un sistema de seguridad con contraseña**. Los datos no se envían a ningún servidor.
