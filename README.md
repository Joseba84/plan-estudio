# Plan de Estudio

Planificador semanal de estudio de **lunes a domingo**, pensado para organizar clases, exámenes, actividades y sesiones de estudio en una cuadrícula horaria clara.

🔗 **App publicada:** https://joseba84.github.io/plan-estudio/

## Qué incluye

- **Horario semanal de lunes a domingo** con navegación por semanas y cuadrícula horaria (08:00–21:00 por defecto; se amplía automáticamente si añades bloques antes o después). La vista **Semana** es la principal; la vista **2 meses** muestra los dos meses siguientes con los exámenes y las sesiones de estudio planificadas, y permite saltar a la semana de cualquier día o sesión.
- **Bloques editables** de cuatro tipos: clase, examen, actividad y estudio. Las **actividades** son eventos que no son de estudio (por ejemplo, entrenamiento, gimnasio o recados): ocupan horario y quedan visibles para conocer tu tiempo disponible real. Haz clic en cualquier hueco para crear uno, o en un bloque para editarlo o eliminarlo.
- **Varios días a la vez:** al programar una clase, actividad o estudio puedes marcar **varios días** en el formulario y el bloque se crea en todos ellos. Al editar un bloque existente se actualiza su día y, si marcas días adicionales, se añaden copias en esos días. Los exámenes siguen usando una fecha concreta.
- **Todas las semanas o solo esta semana:** al crear o editar una clase, actividad o estudio eliges en «Se repite» entre **«Todas las semanas»** (por defecto, forma parte de tu rutina semanal) y **«Solo esta semana»**, que crea el bloque únicamente en la semana que estás viendo; con varios días marcados se crea uno por día, agrupados como evento multidía. Al editar puedes cambiar de opción: «Solo esta semana» deja el bloque solo en la semana de la ocurrencia que abriste y «Todas las semanas» lo vuelve a repetir cada semana. Arrastrar, mover de día o duplicar un bloque de una sola semana mantiene su fecha concreta. En la vista Semana se distinguen de los semanales por un icono de calendario (escritorio, explicado en la leyenda) o la etiqueta «Solo esta semana» (móvil).
- **Reserva automática de huecos libres:** elige materia (por ejemplo, Física), días y franja horaria. La app rellena con «Estudiar Física» los huecos libres de al menos 45 minutos, teniendo en cuenta todas las clases, exámenes y actividades (incluidos entrenamientos). Si un día tienes clase particular o entrenamiento, ese hueco no se reserva.
- **Exámenes con fecha obligatoria y cuenta atrás** («Hoy», «Mañana», «En 8 días»…). Puedes indicar las horas de estudio objetivo o dejar que se estimen automáticamente según los días que falten.
- **Plan de estudio por examen inteligente:** calcula cuánto tiempo libre tienes antes del examen y reparte sesiones de 30–60 minutos evitando clases, actividades, reservas automáticas y otros exámenes. Puedes configurar **horas objetivo, franja horaria, límite diario** (2 h por defecto) y la app reserva una **sesión final de repaso** con las sesiones de estudio espaciadas. Por defecto usa la franja 09:00–20:00 para evitar horas muy tardías. Las sesiones sugeridas aparecen en el calendario semanal y en la vista de dos meses. Al crear un examen puedes desmarcar «Generar plan de estudio» y generarlo después desde la ficha del examen («Generar plan»); si ya tiene plan, «Regenerar plan» lo recalcula con los datos del formulario y, previa confirmación, restaura las sesiones omitidas.
- **Recordatorios locales:** cada bloque puede tener un aviso (5, 10, 15, 30 min, 1 h o 1 día antes). Se activan desde el pie de página o al guardar un bloque con recordatorio y usan notificaciones locales de la PWA mientras la app esté abierta o instalada; no hay servidor push.
- **Copia de seguridad JSON:** desde Perfiles puedes exportar el perfil activo a un archivo `.json` e importarlo después como perfil nuevo o sustituyendo el actual. El archivo es texto legible, no cifrado; se rechazan archivos de más de 1 MB.
- **Eventos multidía en conjunto:** los bloques creados en varios días comparten un grupo; al editar uno aparece la opción de aplicar cambios o eliminar todos los días del evento.
- **Sugerencias eliminables y restaurables:** las sugerencias de reserva automática se pueden omitir por fecha desde su diálogo («Eliminar sugerencia») y las sesiones del plan de examen se pueden omitir desde el bloque del calendario, desde su tarjeta o eliminando una sesión concreta; luego se pueden restaurar desde el panel de reserva automática o desde el plan de estudio.
- **Buscador, filtros y materias:** busca por texto, filtra por tipo o materia y personaliza **color y etiqueta por materia**. En móvil y tablet los filtros quedan plegados tras **«Filtros»** (con contador de filtros activos y «Limpiar» siempre a mano) para dejar el día a la vista; los colores de materia se adaptan al tema claro u oscuro manteniendo contraste AA.
- **Arrastrar, redimensionar y acciones rápidas:** en escritorio puedes arrastrar bloques entre días/horas y redimensionarlos desde su borde inferior; en móvil, una pulsación larga abre acciones para editar, duplicar, mover de día o eliminar.
- **Onboarding, plantillas y guía rápida:** los perfiles vacíos muestran un panel con plantillas (Universidad, Oposiciones, Entrenamiento) y una guía rápida en el pie.
- **Tema oscuro en negro y azul y accesibilidad:** conmutador de tema claro/oscuro persistente (oscuro con fondo negro/azul marino y acento azul noche), soporte de `prefers-color-scheme`, contraste AA, foco visible y opaco, objetivos táctiles de al menos 44 px en móvil, pestañas navegables con flechas, etiquetas ARIA y modo de alto contraste. Cada tipo de bloque tiene una familia cromática propia en ambos temas (clase azul, examen coral, actividad ámbar, estudio verde menta, plan turquesa y reserva automática gris rayada) y la tipografía usa una escala en `rem`: al 200 % las cabeceras envuelven y la cuadrícula semanal aumenta su altura por hora para que los bloques contiguos del mismo día no se solapen ni recorten texto; en móvil el contenido se apila sin scroll horizontal a zoom 200 % (texto, CSS o navegador equivalente a 160–195 px) y los modales ajustan su contenido al ancho disponible con scroll interno. A 1280 px con texto al 200 % la barra lateral crece con la raíz para no partir palabras ni recortar el estado vacío del plan, y `#planList` es una región enfocable por teclado con anillo de foco de 3 px y scroll accesible.
- **Tus perfiles (locales):** cada perfil guarda su propio plan, exámenes, estilos de materias y ajustes en `localStorage`. Puedes crear, cambiar y eliminar perfiles desde la cabecera; los datos de cada perfil quedan separados en este navegador y siguen ahí al recargar o cerrar la página. «Guardar una copia (JSON)» exporta el perfil activo para importarlo después como perfil nuevo.
- **Compartir plan:** botón «Compartir plan» en la fila del perfil, junto al tema y la impresión. Genera un enlace autocontenido (el plan viaja comprimido y codificado, no cifrado, en el hash de la URL, sin backend) que se puede copiar o enviar con la hoja nativa de compartir del móvil. Quien lo abre puede importarlo como **perfil nuevo** o **sustituir los bloques del perfil activo** (acción marcada como peligro).
- **Instalable como app (PWA) en Android e iOS:** incluye `manifest.webmanifest`, iconos, service worker y una sección **«Descargar app»** en la propia web. En Android se instala desde Chrome; en iPhone/iPad desde Safari con «Compartir → Añadir a pantalla de inicio». Funciona sin conexión y se actualiza automáticamente. No requiere tiendas ni genera APK/IPA. **Cuando se abre en modo app (standalone) se ocultan la sección «Descargar app» y el enlace «Instalar app» del pie.**
- **Diseño mobile first (hasta 920 px):** en móvil y tablet la vista semanal usa un selector de días y una agenda vertical táctil (sin scroll horizontal) con el día y el primer bloque en el primer viewport; los filtros se abren con **«Filtros»** y la leyenda y la ayuda viven en **«Tipos y ayuda»**. En un perfil vacío el onboarding y las plantillas aparecen primero, sin contadores a cero ni rejilla vacía. En móvil en horizontal (poca altura) la agenda y la barra lateral se reparten en dos columnas compactas. A partir de 921 px se muestra la cuadrícula semanal completa con la barra lateral; al cruzar ese breakpoint el foco pasa entre «Filtros», «Tipos y ayuda» y la búsqueda sin perder la consulta ni caer en BODY. Incluye impresión del horario y opción de restablecer el plan de ejemplo.
- **Diseño y sistema visual:** la interfaz mantiene la identidad de cuaderno de estudio (papel cálido `#f4f0e8`, verde `#2f5b4f`, azul noche `#5b9dff` en oscuro, serif editorial + sans). La cabecera deja **«Nuevo bloque»** como única acción primaria y agrupa perfil, Compartir, tema e Imprimir en una fila de contexto con botones de 44 px y `aria-label` en móvil. Los estados reales se cuidan: el vacío muestra primero onboarding y plantillas; los errores aparecen junto al campo afectado además del aviso `role="alert"`; el toast vive en el flujo de la página y es sticky para seguir visible al hacer scroll, reservado a no tapar cabecera ni CTA en reposo y con solape transitorio del contenido mientras está visible (no bloquea interacción y se oculta solo); el contraste de la reserva desactivada se mantiene ≥4,5:1. En «2 meses» móvil los exámenes son rombos rellenos y las sesiones anillos, con una lista-resumen de hasta 3 eventos y pista de desplazamiento a 320 px. El sistema de forma usa 4 radios (`8/12/16/20 px`), escala de espacio `4/8` (`4, 8, 12, 16, 24, 32 px`), dos sombras funcionales (tarjeta sutil y modal), un único degradado funcional (rayado de bloques automáticos), píldora reservada a estado/interruptor/contador, un solo anillo de foco de 3 px sin doble borde y filas con divisores dentro de un único panel en Materias. Los bloques que comparten franja se apilan en una pila vertical legible a lo ancho del día (sin scroll horizontal al 100 % y sin partir palabras), y la escala vertical por semana (`--hour-height`) se recalcula al crecer o encoger el texto sin inflarse con el zoom CSS. La barra lateral mantiene el mismo orden DOM, visual y de tabulación (reserva, exámenes y plan) en todos los breakpoints; el onboarding vacío reparte sus 4 acciones en 2×2 en móvil (1 columna a 160 px).
- **Sin build:** HTML, CSS y JavaScript estáticos, listos para GitHub Pages; pruebas E2E con Playwright y CI en GitHub Actions.

## Ejemplo inicial

Al abrir la app por primera vez se carga un ejemplo:

- Lunes, 16:00–17:30: **Clase particular**.
- Martes a domingo, 16:00–18:00: **Estudiar Física** reservado automáticamente en los huecos libres, incluido el fin de semana.

Puedes editar o eliminar cualquier bloque y cambiar la reserva automática desde el panel derecho. Haz clic en un bloque punteado para fijarlo como bloque manual.

Los **perfiles nuevos** se crean vacíos: sin bloques de ejemplo y con la reserva automática desactivada. El perfil inicial sí parte del ejemplo para mostrar la app; el botón «Restablecer plan de ejemplo» solo afecta al perfil activo.

### Cómo se calcula el plan de un examen

1. Se toman los días desde hoy hasta el día anterior al examen.
2. Se descuentan las clases, actividades, exámenes, reservas automáticas y sesiones ya asignadas a otros exámenes.
3. Se usan las franjas libres dentro de la ventana configurada (por defecto 09:00–20:00), con sesiones de 30 a 60 minutos repartidas entre los días disponibles, límite diario configurable (2 h por defecto) y sesión final de repaso.
4. Si no indicas horas objetivo, se estiman automáticamente: `mínimo 2 h`, `0,75 h por día restante`, `máximo 8 h`. Puedes fijar otro valor en el formulario del examen.
5. Si hay menos huecos que horas objetivo, el plan muestra solo lo que cabe e indica cuánto falta.

Los exámenes con fecha son eventos de una sola fecha (no se repiten cada semana), igual que las clases, actividades y bloques de estudio marcados «Solo esta semana»; los que no tienen fecha («Todas las semanas») forman parte de la rutina semanal.

## Uso local

No necesita instalación. Basta con servir la carpeta:

```bash
python3 -m http.server 4173
# abre http://localhost:4173
```

## Pruebas

Las pruebas unitarias de la lógica usan el runner de Node:

```bash
npm test
```

Las pruebas E2E (escritorio, móvil, PWA, recordatorios, backups, filtros, drag & resize, compartir y accesibilidad: axe-core en claro/oscuro a 360, 390, 768 y 1280 px con diálogos, con cinco estilos de materia y en la vista de dos meses; primeros viewports a 320, 360 y 390 px; zoom de texto al 200 % sin solapes entre bloques contiguos y con cinco materias, reflujo a 195 px y modales operables a 160/180/195 px y CSS zoom 2; breakpoint 920 en tablet y móvil horizontal con foco conservado entre filtros y búsqueda; todos los controles interactivos de al menos 44×44 px a 320, 360, 390, 412 y 720 px, también a 160–195 px, al restaurar sugerencias o sesiones y al editar un evento de varios días, y navegación por teclado; y la ola P2: jerarquía de cabecera, microcopy y avisos, error junto al campo, contraste con la reserva desactivada, bloques solapados legibles, «2 meses» con formas y resumen, y el sistema de forma/foco documentado; barra lateral sin palabras partidas, plan vacío entero y `#planList` enfocable con axe 0 a 1280 y texto al 200 %) usan Playwright y `@axe-core/playwright`. Fijan el reloj (martes 22/12/2026, 09:00) y la zona horaria (`Europe/Madrid`), así que el resultado no depende de la fecha ni la hora reales:

```bash
npm install
npx playwright install chromium
npm run test:e2e
# También contra la web publicada:
BASE_URL=https://joseba84.github.io/plan-estudio/ npm run test:e2e
```

Si el puerto 4173 ya está ocupado (por ejemplo, por otra copia del repositorio), Playwright reutiliza ese servidor; en ese caso sirve esta copia en otro puerto y apunta `BASE_URL` a ella.

El workflow `.github/workflows/ci.yml` ejecuta unitarias + E2E en cada push y, en `main`, verifica que GitHub Pages responde correctamente.

## Estructura

```text
index.html          Estructura de la interfaz
styles.css          Estilos mobile first, tema oscuro y componentes
app.js              Renderizado, interacción, diálogos, PWA y recordatorios
logic.js            Lógica pura: validación, huecos, reservas, plan de exámenes, fechas y reminders
storage.js          Perfiles locales, esquema v2 y migraciones de localStorage
sharing.js          Codificación/decodificación de enlaces para compartir planes
manifest.webmanifest Configuración de la app instalable
sw.js               Service worker (caché offline, actualización y notificaciones)
icons/              Iconos de la app (Android, iOS y maskable)
playwright.config.js Configuración de pruebas E2E
tests/              Unitarias (node:test) + E2E (Playwright)
.github/workflows/  CI: pruebas y verificación de GitHub Pages
```

## Instalar como app (Android e iOS)

La web es una PWA instalable:

- **Android (Chrome):** pulsa «Instalar en Android» en la sección «Descargar app» o usa el menú `⋮` → «Instalar app» / «Añadir a pantalla de inicio».
- **iPhone / iPad (Safari):** pulsa «Instalar en iPhone/iPad» o abre Compartir → «Añadir a pantalla de inicio».
- Una vez instalada se abre a pantalla completa, funciona sin conexión (el service worker guarda la app en caché) y recibe las actualizaciones al publicar en GitHub Pages.

No genera APK ni IPA: para publicar en Google Play o App Store habría que empaquetarla con Capacitor y contar con las cuentas de desarrollador y la firma correspondiente.

## Compartir un plan

El botón **«Compartir plan»** (junto al perfil activo) genera un enlace con el plan del perfil actual comprimido y codificado en el hash de la URL (`#plan=...`):

- No usa servidor ni base de datos: el plan viaja dentro del propio enlace.
- El plan va **comprimido y codificado, no cifrado**: cualquiera que tenga el enlace puede leerlo e importarlo.
- Se puede copiar al portapapeles o abrir la hoja nativa de compartir del dispositivo (`navigator.share`) si está disponible.
- El enlace incluye el nombre del perfil y el plan (bloques, exámenes y reserva automática); no incluye otros perfiles ni datos de la cuenta.
- Al abrir el enlace, la app muestra una vista previa y permite **crear un perfil nuevo** con ese plan o **sustituir los bloques del perfil activo**, previa confirmación.
- Los enlaces inválidos, incompletos o que al descomprimirse superan 256 KB se rechazan con un aviso y limpian el hash de la URL.
- Si el plan es demasiado grande para un enlace válido (más de 256 KB sin comprimir o más de 50.000 caracteres), no se genera el enlace y la app sugiere usar «Exportar JSON».

## Perfiles y persistencia

La app usa **perfiles locales** para que cada perfil guarde su propio plan dentro del mismo navegador:

- `plan-estudio-profiles-v1`: lista de perfiles (id, nombre y fecha de creación).
- `plan-estudio-active-profile-v1`: perfil activo.
- `plan-estudio-data-v1:<idPerfil>`: bloques y ajustes de cada perfil, aislados del resto, con `schemaVersion` actual (v3) y migración automática desde datos v1/v2. En cada bloque, `date` vacío significa que se repite cada semana en su `day`; con una fecha `AAAA-MM-DD` ocurre solo ese día (exámenes y bloques «Solo esta semana»).
- `plan-estudio-theme-v1`: preferencia de tema claro/oscuro.
- **Migración automática:** si existía el plan antiguo en `plan-estudio-v1`, al actualizar se copia al perfil «Mi plan» y se elimina la clave antigua.
- El botón «Restablecer plan de ejemplo» solo afecta al perfil activo. Eliminar un perfil borra sus datos de este navegador.
- Los perfiles son locales: **no sincronizan entre dispositivos** y **no son un sistema de seguridad con contraseña**. Los datos no se envían a ningún servidor.
