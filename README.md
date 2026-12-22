# Plan de Estudio

Planificador semanal de estudio de **lunes a domingo**, pensado para organizar clases, exámenes, actividades y sesiones de estudio en una cuadrícula horaria clara.

🔗 **App publicada:** https://joseba84.github.io/plan-estudio/

## Qué incluye

- **Horario semanal de lunes a domingo** con cuadrícula horaria (08:00–21:00 por defecto; se amplía automáticamente si añades bloques antes o después).
- **Bloques editables** de cuatro tipos: clase, examen, actividad y estudio. Las **actividades** son eventos que no son de estudio (por ejemplo, entrenamiento, gimnasio o recados): ocupan horario y quedan visibles para conocer tu tiempo disponible real. Haz clic en cualquier hueco para crear uno, o en un bloque para editarlo o eliminarlo.
- **Reserva automática de huecos libres:** elige materia (por ejemplo, Física), días y franja horaria. La app rellena con «Estudiar Física» los huecos libres de al menos 45 minutos, teniendo en cuenta todas las clases, exámenes y actividades (incluidos entrenamientos). Si un día tienes clase particular o entrenamiento, ese hueco no se reserva.
- **Exámenes con fecha opcional** y cuenta atrás («Hoy», «Mañana», «En 8 días»…).
- **Persistencia básica en el navegador:** los bloques, exámenes y ajustes se guardan automáticamente en `localStorage` y siguen ahí al recargar o cerrar la página.
- **Diseño responsive**, impresión del horario y opción de restablecer el plan de ejemplo.
- **Sin dependencias ni build:** HTML, CSS y JavaScript estáticos, listos para GitHub Pages.

## Ejemplo inicial

Al abrir la app por primera vez se carga un ejemplo:

- Lunes, 16:00–17:30: **Clase particular**.
- Martes a domingo, 16:00–18:00: **Estudiar Física** reservado automáticamente en los huecos libres, incluido el fin de semana.

Puedes editar o eliminar cualquier bloque y cambiar la reserva automática desde el panel derecho. Haz clic en un bloque punteado para fijarlo como bloque manual.

## Uso local

No necesita instalación. Basta con servir la carpeta:

```bash
python3 -m http.server 4173
# abre http://localhost:4173
```

## Pruebas

Las pruebas de la lógica (reserva de huecos, validación, estadísticas, exámenes y normalización de datos) usan el runner de Node:

```bash
npm test
```

## Estructura

```text
index.html   Estructura de la interfaz
styles.css   Estilos y adaptación responsive
app.js       Renderizado, interacción, diálogo y persistencia
logic.js     Lógica pura: validación, huecos, reservas automáticas y estadísticas
tests/       Pruebas unitarias con node:test
```

## Notas sobre la persistencia

Los datos se guardan solo en el navegador donde uses la app (`localStorage`, clave `plan-estudio-v1`). No se envían a ningún servidor ni se comparten entre dispositivos. El botón «Restablecer plan de ejemplo» borra esos datos y vuelve al estado inicial.
