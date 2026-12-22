export const DAYS = [
  { id: 1, name: 'Lunes', short: 'Lun', initial: 'L' },
  { id: 2, name: 'Martes', short: 'Mar', initial: 'M' },
  { id: 3, name: 'Miércoles', short: 'Mié', initial: 'X' },
  { id: 4, name: 'Jueves', short: 'Jue', initial: 'J' },
  { id: 5, name: 'Viernes', short: 'Vie', initial: 'V' },
  { id: 6, name: 'Sábado', short: 'Sáb', initial: 'S' },
  { id: 7, name: 'Domingo', short: 'Dom', initial: 'D' },
];

export const BLOCK_TYPES = {
  clase: { label: 'Clase', plural: 'clases' },
  examen: { label: 'Examen', plural: 'exámenes' },
  actividad: { label: 'Actividad', plural: 'actividades' },
  estudio: { label: 'Estudio', plural: 'estudio' },
};

export const MIN_AUTO_MINUTES = 45;
export const MIN_BLOCK_MINUTES = 15;

export const DEFAULT_AUTO = {
  enabled: true,
  subject: 'Física',
  days: [1, 2, 3, 4, 5, 6, 7],
  start: '16:00',
  end: '18:00',
};

export const DEFAULT_STATE = {
  blocks: [
    {
      id: 'seed-clase-particular',
      title: 'Clase particular',
      type: 'clase',
      subject: '',
      day: 1,
      start: '16:00',
      end: '17:30',
      location: '',
      notes: '',
      date: '',
    },
  ],
  autoStudy: { ...DEFAULT_AUTO, days: [...DEFAULT_AUTO.days] },
};

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function isTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function toMinutes(time) {
  if (!isTime(time)) return NaN;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function fromMinutes(totalMinutes) {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function durationMinutes(block) {
  const start = toMinutes(block.start);
  const end = toMinutes(block.end);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return end - start;
}

export function formatDuration(totalMinutes) {
  const minutes = Math.max(0, Math.round(totalMinutes));
  if (minutes === 0) return '0 min';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${rest} min`;
}

export function dayById(day) {
  return DAYS.find((item) => item.id === Number(day)) || DAYS[0];
}

export function formatTimeRange(start, end) {
  return `${start} – ${end}`;
}

export function blocksOverlap(a, b) {
  const aStart = toMinutes(a.start);
  const aEnd = toMinutes(a.end);
  const bStart = toMinutes(b.start);
  const bEnd = toMinutes(b.end);
  return aStart < bEnd && bStart < aEnd;
}

function normalizeBlockInput(input) {
  const type = Object.prototype.hasOwnProperty.call(BLOCK_TYPES, input?.type) ? input.type : 'estudio';
  return {
    title: String(input?.title ?? '').trim(),
    type,
    subject: String(input?.subject ?? '').trim(),
    day: Number(input?.day),
    start: String(input?.start ?? ''),
    end: String(input?.end ?? ''),
    location: String(input?.location ?? '').trim(),
    notes: String(input?.notes ?? '').trim(),
    date: type === 'examen' ? String(input?.date ?? '').trim() : '',
  };
}

export function validateBlock(input) {
  const block = normalizeBlockInput(input);

  if (!block.title) {
    return { ok: false, field: 'title', error: 'El título es obligatorio.' };
  }
  if (block.title.length > 80) {
    return { ok: false, field: 'title', error: 'El título no puede superar los 80 caracteres.' };
  }
  if (!Number.isInteger(block.day) || block.day < 1 || block.day > 7) {
    return { ok: false, field: 'day', error: 'Selecciona un día de lunes a domingo.' };
  }
  if (!isTime(block.start)) {
    return { ok: false, field: 'start', error: 'La hora de inicio no es válida.' };
  }
  if (!isTime(block.end)) {
    return { ok: false, field: 'end', error: 'La hora de fin no es válida.' };
  }
  if (toMinutes(block.end) <= toMinutes(block.start)) {
    return { ok: false, field: 'end', error: 'La hora de fin debe ser posterior a la de inicio.' };
  }
  if (durationMinutes(block) < MIN_BLOCK_MINUTES) {
    return {
      ok: false,
      field: 'end',
      error: `Un bloque debe durar al menos ${MIN_BLOCK_MINUTES} minutos.`,
    };
  }
  if (block.date && !isValidDateISO(block.date)) {
    return { ok: false, field: 'date', error: 'La fecha del examen no es válida.' };
  }
  return { ok: true, block };
}

export function isValidDateISO(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function normalizeState(raw) {
  const fallback = clone(DEFAULT_STATE);
  if (!raw || typeof raw !== 'object') return fallback;

  let blocks = fallback.blocks;
  if (Array.isArray(raw.blocks)) {
    blocks = raw.blocks
      .map((item, index) => {
        const result = validateBlock(item);
        if (!result.ok) return null;
        return {
          id:
            typeof item.id === 'string' && item.id
              ? item.id
              : `block-restored-${index}-${Math.random().toString(36).slice(2, 8)}`,
          ...result.block,
        };
      })
      .filter(Boolean);
  }

  const rawAuto =
    raw.autoStudy && typeof raw.autoStudy === 'object' ? raw.autoStudy : {};
  const autoStudy = {
    ...DEFAULT_AUTO,
    ...rawAuto,
    enabled: rawAuto.enabled !== undefined ? Boolean(rawAuto.enabled) : DEFAULT_AUTO.enabled,
    subject:
      typeof rawAuto.subject === 'string'
        ? rawAuto.subject.trim().slice(0, 40)
        : DEFAULT_AUTO.subject,
    start: isTime(rawAuto.start) ? rawAuto.start : DEFAULT_AUTO.start,
    end: isTime(rawAuto.end) ? rawAuto.end : DEFAULT_AUTO.end,
    days: Array.isArray(rawAuto.days)
      ? [
          ...new Set(
            rawAuto.days
              .map(Number)
              .filter((day) => Number.isInteger(day) && day >= 1 && day <= 7),
          ),
        ].sort((a, b) => a - b)
      : [...DEFAULT_AUTO.days],
  };

  return { blocks, autoStudy };
}

export function autoStudyTitle(subject) {
  const clean = String(subject ?? '').trim();
  return clean ? `Estudiar ${clean}` : 'Estudiar';
}

export function freeGapsForDay(day, windowStart, windowEnd, manualBlocks) {
  const winStart = toMinutes(windowStart);
  const winEnd = toMinutes(windowEnd);
  if (!Number.isFinite(winStart) || !Number.isFinite(winEnd) || winEnd <= winStart) {
    return [];
  }

  const busy = manualBlocks
    .filter((block) => block.day === Number(day))
    .map((block) => [toMinutes(block.start), toMinutes(block.end)])
    .filter(([start, end]) => Number.isFinite(start) && Number.isFinite(end) && end > start)
    .sort((a, b) => a[0] - b[0]);

  const gaps = [];
  let cursor = winStart;
  for (const [start, end] of busy) {
    if (end <= cursor) continue;
    if (start >= winEnd) break;
    if (start > cursor) {
      gaps.push([cursor, Math.min(start, winEnd)]);
    }
    cursor = Math.max(cursor, end);
    if (cursor >= winEnd) break;
  }
  if (cursor < winEnd) gaps.push([cursor, winEnd]);

  return gaps
    .filter(([start, end]) => end - start >= MIN_AUTO_MINUTES)
    .map(([start, end]) => ({
      day: Number(day),
      start: fromMinutes(start),
      end: fromMinutes(end),
      minutes: end - start,
    }));
}

export function generateAutoBlocks(state) {
  const auto = state?.autoStudy;
  if (!auto || !auto.enabled) return [];
  if (!isTime(auto.start) || !isTime(auto.end)) return [];
  if (toMinutes(auto.end) <= toMinutes(auto.start)) return [];

  const title = autoStudyTitle(auto.subject);
  const subject = String(auto.subject ?? '').trim();
  const days = Array.isArray(auto.days) ? auto.days : [];

  const result = [];
  for (const day of days) {
    const gaps = freeGapsForDay(day, auto.start, auto.end, state.blocks);
    for (const gap of gaps) {
      result.push({
        id: `auto-${day}-${gap.start.replace(':', '')}-${gap.end.replace(':', '')}`,
        title,
        type: 'estudio',
        subject,
        day,
        start: gap.start,
        end: gap.end,
        location: '',
        notes: 'Hueco libre reservado automáticamente. Haz clic para fijarlo como bloque.',
        date: '',
        auto: true,
      });
    }
  }
  return result;
}

export function getDisplayBlocks(state) {
  return [...state.blocks, ...generateAutoBlocks(state)];
}

export function getWeekStats(state) {
  const displayed = getDisplayBlocks(state);
  const totalMinutes = displayed.reduce((sum, block) => sum + durationMinutes(block), 0);
  const studyMinutes = displayed
    .filter((block) => block.type === 'estudio')
    .reduce((sum, block) => sum + durationMinutes(block), 0);
  const exams = displayed.filter((block) => block.type === 'examen');
  const autoCount = displayed.filter((block) => block.auto).length;
  return {
    totalBlocks: displayed.length,
    fixedBlocks: state.blocks.length,
    autoBlocks: autoCount,
    totalMinutes,
    studyMinutes,
    examCount: exams.length,
  };
}

export function layoutBlocks(blocks) {
  const sorted = [...blocks].sort(
    (a, b) =>
      toMinutes(a.start) - toMinutes(b.start) ||
      toMinutes(b.end) - toMinutes(a.end),
  );
  const result = [];
  let cluster = [];
  let clusterEnd = -1;

  const flush = () => {
    if (!cluster.length) return;
    const columnEnds = [];
    const laidOut = cluster.map((block) => {
      const start = toMinutes(block.start);
      const end = toMinutes(block.end);
      let column = columnEnds.findIndex((columnEnd) => columnEnd <= start);
      if (column === -1) {
        column = columnEnds.length;
        columnEnds.push(end);
      } else {
        columnEnds[column] = end;
      }
      return { ...block, column };
    });
    const columns = columnEnds.length;
    for (const item of laidOut) {
      result.push({ ...item, columns });
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const block of sorted) {
    const start = toMinutes(block.start);
    const end = toMinutes(block.end);
    if (cluster.length && start >= clusterEnd) flush();
    cluster.push(block);
    clusterEnd = Math.max(clusterEnd, end);
  }
  flush();
  return result;
}

export function getCalendarRange(blocks) {
  let startHour = 8;
  let endHour = 21;
  for (const block of blocks) {
    const start = toMinutes(block.start);
    const end = toMinutes(block.end);
    if (Number.isNaN(start) || Number.isNaN(end)) continue;
    startHour = Math.min(startHour, Math.floor(start / 60));
    endHour = Math.max(endHour, Math.ceil(end / 60));
  }
  startHour = Math.max(0, startHour);
  endHour = Math.min(24, Math.max(startHour + 1, endHour));
  return { startHour, endHour };
}

export function daysUntil(dateISO, today = new Date()) {
  if (!isValidDateISO(dateISO)) return null;
  const [year, month, day] = dateISO.split('-').map(Number);
  const target = Date.UTC(year, month - 1, day);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target - now) / 86400000);
}

export function getExams(state) {
  return state.blocks
    .filter((block) => block.type === 'examen')
    .sort((a, b) => {
      const aHasDate = isValidDateISO(a.date);
      const bHasDate = isValidDateISO(b.date);
      if (aHasDate && bHasDate && a.date !== b.date) return a.date.localeCompare(b.date);
      if (aHasDate !== bHasDate) return aHasDate ? -1 : 1;
      return (
        a.day - b.day ||
        toMinutes(a.start) - toMinutes(b.start) ||
        a.title.localeCompare(b.title, 'es')
      );
    });
}

export function countdownLabel(dateISO, today = new Date()) {
  const days = daysUntil(dateISO, today);
  if (days === null) return '';
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Mañana';
  if (days === -1) return 'Ayer';
  if (days > 1) return `En ${days} días`;
  return `Hace ${Math.abs(days)} días`;
}

export function toLocalDateISO(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
