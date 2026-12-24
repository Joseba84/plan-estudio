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

export const SCHEMA_VERSION = 3;
export const MIN_AUTO_MINUTES = 45;
export const MIN_BLOCK_MINUTES = 15;
export const DEFAULT_MAX_DAILY_MINUTES = 120;

export const DEFAULT_AUTO = {
  enabled: true,
  subject: 'Física',
  days: [1, 2, 3, 4, 5, 6, 7],
  start: '16:00',
  end: '18:00',
};

export const EMPTY_STATE = {
  schemaVersion: SCHEMA_VERSION,
  blocks: [],
  autoStudy: { ...DEFAULT_AUTO, enabled: false, days: [...DEFAULT_AUTO.days] },
  subjectStyles: {},
  skippedAutoDates: [],
  skippedPlanSessions: [],
};

export const DEFAULT_STATE = {
  schemaVersion: SCHEMA_VERSION,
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
      studyHours: null,
      seriesId: '',
      reminderMinutes: null,
      studyWindowStart: '',
      studyWindowEnd: '',
      maxDailyMinutes: null,
    },
  ],
  autoStudy: { ...DEFAULT_AUTO, days: [...DEFAULT_AUTO.days] },
  subjectStyles: {},
  skippedAutoDates: [],
  skippedPlanSessions: [],
};

export const PLAN_WINDOW = {
  start: '09:00',
  end: '20:00',
  startMinutes: 9 * 60,
  endMinutes: 20 * 60,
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
  const isExam = type === 'examen';
  const date = String(input?.date ?? '').trim();
  const hasDate = isValidDateISO(date);
  const optionalNumber = (value) =>
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim() === '')
      ? null
      : Number(value);
  // Free texts are capped to the form maxlength so imported data stays bounded.
  return {
    title: String(input?.title ?? '').trim(),
    type,
    subject: String(input?.subject ?? '').trim().slice(0, 40),
    // A valid date is authoritative: the weekday always follows it.
    day: hasDate ? weekdayFromISO(date) : Number(input?.day),
    start: String(input?.start ?? ''),
    end: String(input?.end ?? ''),
    location: String(input?.location ?? '').trim().slice(0, 60),
    notes: String(input?.notes ?? '').trim().slice(0, 300),
    // Exams must have a valid date (checked below). Other blocks with a valid
    // date happen only that day ("Solo esta semana"); otherwise they repeat weekly.
    date: isExam || hasDate ? date : '',
    studyHours: isExam ? optionalNumber(input?.studyHours) : null,
    seriesId: typeof input?.seriesId === 'string' ? input.seriesId.trim().slice(0, 100) : '',
    reminderMinutes: optionalNumber(input?.reminderMinutes),
    studyWindowStart: isExam ? String(input?.studyWindowStart ?? '').trim() : '',
    studyWindowEnd: isExam ? String(input?.studyWindowEnd ?? '').trim() : '',
    maxDailyMinutes: isExam ? optionalNumber(input?.maxDailyMinutes) : null,
    // Exams get a study plan unless it was explicitly turned off.
    studyPlan: isExam ? input?.studyPlan !== false : null,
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
  if (
    block.studyHours !== null &&
    (!Number.isFinite(block.studyHours) || block.studyHours < 0.5 || block.studyHours > 40)
  ) {
    return {
      ok: false,
      field: 'studyHours',
      error: 'Las horas de estudio deben estar entre 0,5 y 40.',
    };
  }
  if (
    block.reminderMinutes !== null &&
    (!Number.isFinite(block.reminderMinutes) ||
      !Number.isInteger(block.reminderMinutes) ||
      block.reminderMinutes < 1 ||
      block.reminderMinutes > 10080)
  ) {
    return {
      ok: false,
      field: 'reminderMinutes',
      error: 'El recordatorio debe estar entre 1 minuto y 7 días.',
    };
  }
  if (block.studyWindowStart && !isTime(block.studyWindowStart)) {
    return {
      ok: false,
      field: 'studyWindowStart',
      error: 'La hora de inicio de la franja de estudio no es válida.',
    };
  }
  if (block.studyWindowEnd && !isTime(block.studyWindowEnd)) {
    return {
      ok: false,
      field: 'studyWindowEnd',
      error: 'La hora de fin de la franja de estudio no es válida.',
    };
  }
  if (
    block.studyWindowStart &&
    block.studyWindowEnd &&
    toMinutes(block.studyWindowEnd) <= toMinutes(block.studyWindowStart)
  ) {
    return {
      ok: false,
      field: 'studyWindowEnd',
      error: 'La hora de fin de la franja debe ser posterior a la de inicio.',
    };
  }
  if (
    block.maxDailyMinutes !== null &&
    (!Number.isFinite(block.maxDailyMinutes) ||
      block.maxDailyMinutes < 30 ||
      block.maxDailyMinutes > 720)
  ) {
    return {
      ok: false,
      field: 'maxDailyMinutes',
      error: 'El límite diario debe estar entre 30 min y 12 h.',
    };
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

export function toLocalDateISO(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateISO) {
  if (!isValidDateISO(dateISO)) return null;
  const [year, month, day] = dateISO.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDaysDate(date, days) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function startOfWeekDate(date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const jsDay = start.getDay();
  const diff = jsDay === 0 ? -6 : 1 - jsDay;
  start.setDate(start.getDate() + diff);
  return start;
}

export function startOfMonthDate(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function addMonthsDate(date, months) {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

// Date of `day` (1 = Monday … 7 = Sunday) in the Monday-to-Sunday week of `dateISO`.
export function dateOfWeekday(dateISO, day) {
  const date = parseLocalDate(dateISO);
  if (!date) return '';
  return toLocalDateISO(addDaysDate(startOfWeekDate(date), Number(day) - 1));
}

export function weekdayFromISO(dateISO) {
  const date = parseLocalDate(dateISO);
  if (!date) return null;
  const jsDay = date.getDay();
  return jsDay === 0 ? 7 : jsDay;
}

export function getWeekDateISOs(weekStartISO) {
  const start = parseLocalDate(weekStartISO);
  if (!start) return [];
  const dates = [];
  for (let index = 0; index < 7; index += 1) {
    dates.push(toLocalDateISO(addDaysDate(start, index)));
  }
  return dates;
}

export function getMonthGridDates(year, monthIndex) {
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  const start = startOfWeekDate(first);
  const lastWeekStart = startOfWeekDate(last);
  const end = addDaysDate(lastWeekStart, 6);
  const dates = [];
  let cursor = new Date(start);
  while (cursor <= end) {
    dates.push(toLocalDateISO(cursor));
    cursor = addDaysDate(cursor, 1);
  }
  return dates;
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
            typeof item.id === 'string' && item.id && item.id.length <= 100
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

  const rawSubjectStyles =
    raw.subjectStyles && typeof raw.subjectStyles === 'object'
      ? raw.subjectStyles
      : {};
  const subjectStyles = {};
  for (const [rawSubject, rawStyle] of Object.entries(rawSubjectStyles)) {
    const subject = String(rawSubject ?? '').trim().slice(0, 40);
    if (!subject || !rawStyle || typeof rawStyle !== 'object') continue;
    const color =
      typeof rawStyle.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(rawStyle.color)
        ? rawStyle.color.toLowerCase()
        : '';
    const tag = typeof rawStyle.tag === 'string' ? rawStyle.tag.trim().slice(0, 16) : '';
    if (color || tag) subjectStyles[subject] = { color, tag };
  }

  const skippedAutoDates = Array.isArray(raw.skippedAutoDates)
    ? [...new Set(raw.skippedAutoDates.filter(isValidDateISO))].sort()
    : [];
  const skippedPlanSessions = Array.isArray(raw.skippedPlanSessions)
    ? [
        ...new Set(
          raw.skippedPlanSessions.filter(
            (key) => typeof key === 'string' && key.length > 0 && key.length <= 200,
          ),
        ),
      ].sort()
    : [];

  // Esquema actual (v3): añade seriesId, recordatorios, franja de examen,
  // límite diario, estilos de materias y sugerencias omitidas/restaurables.
  // Los datos v1/v2 se normalizan y migran aquí.
  return {
    schemaVersion: SCHEMA_VERSION,
    blocks,
    autoStudy,
    subjectStyles,
    skippedAutoDates,
    skippedPlanSessions,
  };
}

export function autoStudyTitle(subject) {
  const clean = String(subject ?? '').trim();
  return clean ? `Estudiar ${clean}` : 'Estudiar';
}

export function isDatedBlock(block) {
  return isValidDateISO(block?.date);
}

export function getRecurringBlocks(state) {
  return (state?.blocks || []).filter((block) => !isDatedBlock(block));
}

export function getBlocksForDate(state, dateISO) {
  const weekday = weekdayFromISO(dateISO);
  if (!weekday) return [];
  const recurring = getRecurringBlocks(state).filter(
    (block) => Number(block.day) === weekday,
  );
  const dated = (state?.blocks || []).filter(
    (block) => isDatedBlock(block) && block.date === dateISO,
  );
  return [...recurring, ...dated].map((block) => ({ ...block, day: weekday }));
}

function freeIntervalsInWindow(start, end, busyIntervals) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];
  const busy = busyIntervals
    .map(([a, b]) => [Math.max(a, start), Math.min(b, end)])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a)
    .sort((a, b) => a[0] - b[0]);

  const gaps = [];
  let cursor = start;
  for (const [a, b] of busy) {
    if (b <= cursor) continue;
    if (a > cursor) gaps.push([cursor, Math.min(a, end)]);
    cursor = Math.max(cursor, b);
    if (cursor >= end) break;
  }
  if (cursor < end) gaps.push([cursor, end]);
  return gaps.filter(([a, b]) => b > a);
}

export function freeGapsForDay(day, windowStart, windowEnd, manualBlocks) {
  const winStart = toMinutes(windowStart);
  const winEnd = toMinutes(windowEnd);
  if (!Number.isFinite(winStart) || !Number.isFinite(winEnd) || winEnd <= winStart) {
    return [];
  }

  const busy = manualBlocks
    .filter((block) => block.day === Number(day))
    .map((block) => [toMinutes(block.start), toMinutes(block.end)]);

  return freeIntervalsInWindow(winStart, winEnd, busy)
    .filter(([start, end]) => end - start >= MIN_AUTO_MINUTES)
    .map(([start, end]) => ({
      day: Number(day),
      start: fromMinutes(start),
      end: fromMinutes(end),
      minutes: end - start,
    }));
}

function validAutoWindow(auto) {
  if (!auto || !auto.enabled) return false;
  if (!isTime(auto.start) || !isTime(auto.end)) return false;
  return toMinutes(auto.end) > toMinutes(auto.start);
}

export function generateAutoBlocks(state) {
  const auto = state?.autoStudy;
  if (!validAutoWindow(auto)) return [];

  const title = autoStudyTitle(auto.subject);
  const subject = String(auto.subject ?? '').trim();
  const days = Array.isArray(auto.days) ? auto.days : [];
  const recurring = getRecurringBlocks(state);

  const result = [];
  for (const day of days) {
    const gaps = freeGapsForDay(day, auto.start, auto.end, recurring);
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
        studyHours: null,
        auto: true,
      });
    }
  }
  return result;
}

export function generateAutoBlocksForDate(state, dateISO) {
  if (
    Array.isArray(state?.skippedAutoDates) &&
    state.skippedAutoDates.includes(dateISO)
  ) {
    return [];
  }
  const auto = state?.autoStudy;
  if (!validAutoWindow(auto)) return [];
  const weekday = weekdayFromISO(dateISO);
  if (!weekday) return [];
  const days = Array.isArray(auto.days) ? auto.days : [];
  if (!days.includes(weekday)) return [];

  const busy = getBlocksForDate(state, dateISO);
  const gaps = freeGapsForDay(weekday, auto.start, auto.end, busy);
  const title = autoStudyTitle(auto.subject);
  const subject = String(auto.subject ?? '').trim();

  return gaps.map((gap) => ({
    id: `auto-${dateISO}-${gap.start.replace(':', '')}-${gap.end.replace(':', '')}`,
    title,
    type: 'estudio',
    subject,
    day: weekday,
    start: gap.start,
    end: gap.end,
    location: '',
    notes: 'Hueco libre reservado automáticamente. Haz clic para fijarlo como bloque.',
    date: dateISO,
    studyHours: null,
    auto: true,
  }));
}

export function generateAutoBlocksForWeek(state, weekStartISO) {
  return getWeekDateISOs(weekStartISO).flatMap((dateISO) =>
    generateAutoBlocksForDate(state, dateISO),
  );
}

export function getDisplayBlocks(state) {
  return [...state.blocks, ...generateAutoBlocks(state)];
}

export function getStatsFromBlocks(blocks) {
  const totalMinutes = blocks.reduce((sum, block) => sum + durationMinutes(block), 0);
  const studyMinutes = blocks
    .filter((block) => block.type === 'estudio' || block.type === 'plan')
    .reduce((sum, block) => sum + durationMinutes(block), 0);
  const exams = blocks.filter((block) => block.type === 'examen');
  const autoCount = blocks.filter((block) => block.auto).length;
  return {
    totalBlocks: blocks.length,
    autoBlocks: autoCount,
    totalMinutes,
    studyMinutes,
    examCount: exams.length,
  };
}

export function getWeekStats(state) {
  const displayed = getDisplayBlocks(state);
  return {
    ...getStatsFromBlocks(displayed),
    fixedBlocks: state.blocks.length,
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

// Adjacent or chained overlapping blocks share a day stack instead of narrow
// side-by-side columns; keep grouping in one pure helper.
export function groupOverlapClusters(blocks) {
  const sorted = [...blocks].sort(
    (a, b) =>
      toMinutes(a.start) - toMinutes(b.start) ||
      toMinutes(b.end) - toMinutes(a.end),
  );
  const clusters = [];
  let current = [];
  let clusterEnd = -1;
  for (const block of sorted) {
    const start = toMinutes(block.start);
    const end = toMinutes(block.end);
    if (current.length && start >= clusterEnd) {
      clusters.push(current);
      current = [];
      clusterEnd = -1;
    }
    current.push(block);
    clusterEnd = Math.max(clusterEnd, end);
  }
  if (current.length) clusters.push(current);
  return clusters;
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

export function estimateStudyHours(daysUntilExam) {
  if (!Number.isFinite(daysUntilExam) || daysUntilExam <= 0) return 2;
  return Math.min(8, Math.max(2, Math.ceil(daysUntilExam * 0.75)));
}

export function examStudyTitle(exam) {
  const subject = String(exam?.subject ?? '').trim();
  if (subject) return `Estudiar ${subject}`;
  const cleanTitle = String(exam?.title ?? '')
    .replace(/^examen\s+(de\s+|del\s+)?/i, '')
    .replace(/^examen\s*:\s*/i, '')
    .trim();
  return cleanTitle ? `Estudiar ${cleanTitle}` : 'Estudiar para el examen';
}

export function examReviewTitle(exam) {
  const subject = String(exam?.subject ?? '').trim();
  if (subject) return `Repaso final · ${subject}`;
  const cleanTitle = String(exam?.title ?? '')
    .replace(/^examen\s+(de\s+|del\s+)?/i, '')
    .replace(/^examen\s*:\s*/i, '')
    .trim();
  return cleanTitle ? `Repaso final · ${cleanTitle}` : 'Repaso final del examen';
}

function ceilToStep(minutes, step) {
  return Math.ceil(minutes / step) * step;
}

function floorToStep(minutes, step) {
  return Math.floor(minutes / step) * step;
}

function usableMinutes([start, end]) {
  const alignedStart = ceilToStep(start, 15);
  const alignedEnd = floorToStep(end, 15);
  return Math.max(0, alignedEnd - alignedStart);
}

function placeStudySession({
  dayData,
  dayIndex,
  desired,
  maxDailyMinutes,
  allocatedMinutes,
  remainingIntervals,
  sessions,
  title,
  kind,
  examId,
  subject,
}) {
  const remainingCap = maxDailyMinutes - allocatedMinutes[dayIndex];
  if (remainingCap < 30) return 0;
  const intervals = remainingIntervals[dayIndex];
  let best = null;

  for (let intervalIndex = 0; intervalIndex < intervals.length; intervalIndex += 1) {
    const [a, b] = intervals[intervalIndex];
    const alignedStart = ceilToStep(a, 15);
    const alignedEnd = floorToStep(b, 15);
    const capacity = alignedEnd - alignedStart;
    if (capacity < 30) continue;

    const duration = Math.min(
      desired,
      remainingCap,
      floorToStep(capacity, 15),
    );
    if (duration < 30) continue;
    if (!best || duration > best.duration) {
      best = { intervalIndex, a, b, alignedStart, duration };
    }
    if (duration === desired) break;
  }

  if (!best) return 0;

  const { intervalIndex, a, b, alignedStart, duration } = best;
  const end = alignedStart + duration;
  sessions.push({
    date: dayData[dayIndex].date,
    day: weekdayFromISO(dayData[dayIndex].date),
    start: fromMinutes(alignedStart),
    end: fromMinutes(end),
    minutes: duration,
    title,
    kind,
    examId,
    subject,
  });

  const updatedIntervals = [];
  intervals.forEach((interval, index) => {
    if (index !== intervalIndex) {
      updatedIntervals.push(interval);
      return;
    }
    if (a < alignedStart) updatedIntervals.push([a, alignedStart]);
    if (end < b) updatedIntervals.push([end, b]);
  });
  remainingIntervals[dayIndex] = updatedIntervals;
  allocatedMinutes[dayIndex] += duration;
  return duration;
}

export function planSessionKey(examId, dateISO, start) {
  return `${examId}|${dateISO}|${start}`;
}

// Exam fields that decide where its study sessions go (see buildStudyPlans).
const EXAM_PLAN_FIELDS = [
  'type',
  'date',
  'studyHours',
  'studyWindowStart',
  'studyWindowEnd',
  'maxDailyMinutes',
];

/**
 * Skipped session keys only match the plan they were skipped from. Drops the
 * exam's keys when it is deleted (no `after`) or its plan inputs change, so
 * stale keys neither linger nor hide sessions of the new plan.
 */
export function pruneSkippedPlanSessions(skippedKeys, before, after = null) {
  const keys = Array.isArray(skippedKeys) ? skippedKeys : [];
  if (before?.type !== 'examen') return keys;
  if (after && EXAM_PLAN_FIELDS.every((field) => before[field] === after[field])) {
    return keys;
  }
  const prefix = `${before.id}|`;
  return keys.filter((key) => !key.startsWith(prefix));
}

/**
 * Builds study plans for all exams. Sessions are spread across free slots
 * before each exam respecting classes, activities, automatic study and other
 * exams, a per-exam time window, a daily limit and a final review session.
 */
export function buildStudyPlans(state, now = new Date()) {
  const exams = getExams(state).filter((exam) => exam.studyPlan !== false);
  const extraBusy = [];
  const plans = [];
  const todayISO = toLocalDateISO(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const skippedPlanSessions = new Set(
    Array.isArray(state?.skippedPlanSessions) ? state.skippedPlanSessions : [],
  );

  for (const exam of exams) {
    const windowStartMinutes = isTime(exam.studyWindowStart)
      ? toMinutes(exam.studyWindowStart)
      : PLAN_WINDOW.startMinutes;
    const windowEndMinutes = isTime(exam.studyWindowEnd)
      ? toMinutes(exam.studyWindowEnd)
      : PLAN_WINDOW.endMinutes;
    const validWindow =
      Number.isFinite(windowStartMinutes) &&
      Number.isFinite(windowEndMinutes) &&
      windowEndMinutes > windowStartMinutes;
    const planStartMinutes = validWindow ? windowStartMinutes : PLAN_WINDOW.startMinutes;
    const planEndMinutes = validWindow ? windowEndMinutes : PLAN_WINDOW.endMinutes;
    const maxDailyMinutes =
      Number.isFinite(exam.maxDailyMinutes) && exam.maxDailyMinutes >= 30
        ? Math.min(720, exam.maxDailyMinutes)
        : DEFAULT_MAX_DAILY_MINUTES;

    const base = {
      examId: exam.id,
      examTitle: exam.title,
      subject: exam.subject || '',
      examDate: exam.date || '',
      examStart: exam.start,
      examEnd: exam.end,
      windowStart: fromMinutes(planStartMinutes),
      windowEnd: fromMinutes(planEndMinutes),
      maxDailyMinutes,
      sessions: [],
      targetMinutes: 0,
      availableMinutes: 0,
      scheduledMinutes: 0,
      missingMinutes: 0,
      skippedSessionCount: 0,
      skippedKeys: [],
      skippedMinutes: 0,
      automaticTarget: false,
      daysUntil: null,
      status: 'unscheduled',
    };

    if (!isValidDateISO(exam.date)) {
      plans.push({ ...base, status: 'no-date' });
      continue;
    }

    const daysLeft = daysUntil(exam.date, now);
    base.daysUntil = daysLeft;
    if (daysLeft < 0) {
      plans.push({ ...base, status: 'past' });
      continue;
    }
    if (daysLeft === 0) {
      plans.push({ ...base, status: 'today' });
      continue;
    }

    const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const examDay = parseLocalDate(exam.date);
    const dates = [];
    for (
      let cursor = startDay;
      cursor < examDay;
      cursor = addDaysDate(cursor, 1)
    ) {
      dates.push(toLocalDateISO(cursor));
    }

    const dayData = dates.map((dateISO) => {
      const weekday = weekdayFromISO(dateISO);
      const busyBlocks = [
        ...getBlocksForDate(state, dateISO),
        ...generateAutoBlocksForDate(state, dateISO),
        ...extraBusy
          .filter((session) => session.date === dateISO)
          .map((session) => ({ ...session, day: weekday })),
      ];
      const busyIntervals = busyBlocks.map((block) => [
        toMinutes(block.start),
        toMinutes(block.end),
      ]);
      let dayStart = planStartMinutes;
      if (dateISO === todayISO) {
        dayStart = Math.max(dayStart, ceilToStep(nowMinutes, 15));
      }
      const intervals = freeIntervalsInWindow(
        dayStart,
        planEndMinutes,
        busyIntervals,
      );
      return { date: dateISO, intervals };
    });

    const availableMinutes = dayData.reduce(
      (sum, day) =>
        sum + day.intervals.reduce((daySum, [a, b]) => daySum + (b - a), 0),
      0,
    );

    const automaticTarget = !(
      Number.isFinite(exam.studyHours) && exam.studyHours > 0
    );
    const targetHours = automaticTarget
      ? estimateStudyHours(daysLeft)
      : exam.studyHours;
    const targetMinutes = Math.round(targetHours * 60);

    const remainingIntervals = dayData.map((day) =>
      day.intervals.map(([a, b]) => [a, b]),
    );
    const allocatedMinutes = new Array(dayData.length).fill(0);
    const candidateIndices = [];
    dayData.forEach((day, index) => {
      if (day.intervals.some((interval) => usableMinutes(interval) >= 30)) {
        candidateIndices.push(index);
      }
    });

    const sessions = [];
    const reviewMinutes =
      targetMinutes >= 240 ? 60 : targetMinutes >= 90 ? 30 : 0;
    let learningRemaining = Math.max(0, targetMinutes - reviewMinutes);
    const initialLearningRemaining = learningRemaining;
    const estimatedLearningSessions = Math.max(
      1,
      Math.ceil(initialLearningRemaining / 60),
    );
    const learningDayIndices =
      candidateIndices.length > 1 && reviewMinutes > 0
        ? candidateIndices.slice(0, -1)
        : [...candidateIndices];
    const studyTitle = examStudyTitle(exam);
    const subject = exam.subject || '';

    let attempt = 0;
    let safety = 0;
    while (
      learningRemaining >= 30 &&
      learningDayIndices.length > 0 &&
      safety < 200
    ) {
      safety += 1;
      const count = learningDayIndices.length;
      const preferred =
        count === 1
          ? 0
          : Math.min(
              count - 1,
              Math.round(
                (attempt * (count - 1)) /
                  Math.max(1, estimatedLearningSessions - 1),
              ),
            );
      const order = [];
      for (let offset = 0; offset < count; offset += 1) {
        const candidates =
          offset === 0 ? [preferred] : [preferred + offset, preferred - offset];
        for (const position of candidates) {
          if (position >= 0 && position < count && !order.includes(position)) {
            order.push(position);
          }
        }
      }

      const desired = Math.min(60, learningRemaining);
      let placed = 0;
      for (const position of order) {
        placed = placeStudySession({
          dayData,
          dayIndex: learningDayIndices[position],
          desired,
          maxDailyMinutes,
          allocatedMinutes,
          remainingIntervals,
          sessions,
          title: studyTitle,
          kind: 'learning',
          examId: exam.id,
          subject,
        });
        if (placed > 0) break;
      }

      if (!placed && learningDayIndices.length < candidateIndices.length) {
        for (const dayIndex of candidateIndices) {
          placed = placeStudySession({
            dayData,
            dayIndex,
            desired,
            maxDailyMinutes,
            allocatedMinutes,
            remainingIntervals,
            sessions,
            title: studyTitle,
            kind: 'learning',
            examId: exam.id,
            subject,
          });
          if (placed > 0) break;
        }
      }

      if (!placed) break;
      learningRemaining -= placed;
      attempt += 1;
    }

    let reviewRemaining = reviewMinutes;
    if (reviewRemaining >= 30) {
      for (let position = candidateIndices.length - 1; position >= 0; position -= 1) {
        const placed = placeStudySession({
          dayData,
          dayIndex: candidateIndices[position],
          desired: Math.min(60, reviewRemaining),
          maxDailyMinutes,
          allocatedMinutes,
          remainingIntervals,
          sessions,
          title: examReviewTitle(exam),
          kind: 'review',
          examId: exam.id,
          subject,
        });
        if (placed > 0) {
          reviewRemaining -= placed;
          break;
        }
      }
    }

    const skippedHere = sessions.filter((session) =>
      skippedPlanSessions.has(planSessionKey(exam.id, session.date, session.start)),
    );
    const activeSessions = sessions.filter(
      (session) =>
        !skippedPlanSessions.has(planSessionKey(exam.id, session.date, session.start)),
    );
    sessions.length = 0;
    sessions.push(...activeSessions);

    sessions.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        toMinutes(a.start) - toMinutes(b.start),
    );
    const scheduledMinutes = sessions.reduce(
      (sum, session) => sum + session.minutes,
      0,
    );
    const skippedMinutes = skippedHere.reduce(
      (sum, session) => sum + session.minutes,
      0,
    );
    const missingMinutes = Math.max(0, targetMinutes - scheduledMinutes);
    let status = 'full';
    if (sessions.length === 0) status = 'none';
    else if (missingMinutes > 0) status = 'partial';

    extraBusy.push(...sessions);
    plans.push({
      ...base,
      sessions,
      targetMinutes,
      automaticTarget,
      availableMinutes,
      scheduledMinutes,
      missingMinutes,
      skippedSessionCount: skippedHere.length,
      skippedKeys: skippedHere.map((session) =>
        planSessionKey(exam.id, session.date, session.start),
      ),
      skippedMinutes,
      status,
    });
  }

  return plans;
}

/**
 * Skipped session keys that still match a session of the current plans. Keys
 * orphaned by any change (other blocks, auto study, time) are dropped so they
 * cannot hide a later session that happens to land on the same slot.
 */
export function liveSkippedPlanSessions(state, now = new Date()) {
  return buildStudyPlans(state, now)
    .flatMap((plan) => plan.skippedKeys)
    .sort();
}

export function getUpcomingReminders(state, now = new Date(), horizonDays = 21) {
  const reminders = [];
  const nowTime = now.getTime();
  const maxTime = nowTime + horizonDays * 86400000;

  for (const block of state?.blocks || []) {
    const reminderMinutes = Number(block.reminderMinutes);
    if (!Number.isFinite(reminderMinutes) || reminderMinutes < 1) continue;
    const startMinutes = toMinutes(block.start);
    if (!Number.isFinite(startMinutes)) continue;

    let eventDate = null;
    const isDated = isDatedBlock(block);
    if (isDated) {
      eventDate = parseLocalDate(block.date);
      if (!eventDate) continue;
      eventDate.setHours(Math.floor(startMinutes / 60), startMinutes % 60, 0, 0);
      if (eventDate.getTime() <= nowTime) continue;
    } else {
      const weekday = Number(block.day);
      if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) continue;
      const nowDay = now.getDay() === 0 ? 7 : now.getDay();
      const delta = (weekday - nowDay + 7) % 7;
      eventDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      eventDate.setDate(eventDate.getDate() + delta);
      eventDate.setHours(Math.floor(startMinutes / 60), startMinutes % 60, 0, 0);
    }

    let triggerAt = new Date(eventDate.getTime() - reminderMinutes * 60000);
    if (!isDated) {
      while (eventDate.getTime() <= nowTime || triggerAt.getTime() <= nowTime) {
        eventDate.setDate(eventDate.getDate() + 7);
        triggerAt = new Date(eventDate.getTime() - reminderMinutes * 60000);
      }
    }
    if (triggerAt.getTime() <= nowTime || triggerAt.getTime() > maxTime) continue;

    const typeLabel = BLOCK_TYPES[block.type]?.label || 'Bloque';
    const whenLabel =
      reminderMinutes === 1440
        ? 'Es mañana'
        : reminderMinutes === 60
          ? 'Empieza en 1 h'
          : `Empieza en ${formatDuration(reminderMinutes)}`;
    const location = block.location ? ` · ${block.location}` : '';

    reminders.push({
      key: `${block.id}@${eventDate.getTime()}`,
      blockId: block.id,
      title: `${typeLabel}: ${block.title}`,
      body: `${whenLabel} · ${formatTimeRange(block.start, block.end)}${location}`,
      triggerAt,
      eventAt: eventDate,
      reminderMinutes,
    });
  }

  return reminders.sort((a, b) => a.triggerAt - b.triggerAt);
}

/* ---------- Subject colour tokens ---------- */

function parseHexColor(hex) {
  const value = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return null;
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }) {
  const channel = (value) =>
    Math.round(Math.max(0, Math.min(255, value)))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

function mixHex(fromHex, toHex, amount) {
  const from = parseHexColor(fromHex);
  const to = parseHexColor(toHex);
  const ratio = Math.max(0, Math.min(1, amount));
  return rgbToHex({
    r: from.r + (to.r - from.r) * ratio,
    g: from.g + (to.g - from.g) * ratio,
    b: from.b + (to.b - from.b) * ratio,
  });
}

function rgbToHsl({ r, g, b }) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return { h: 0, s: 0, l: lightness };
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue;
  if (max === red) hue = ((green - blue) / delta) % 6;
  else if (max === green) hue = (blue - red) / delta + 2;
  else hue = (red - green) / delta + 4;
  hue *= 60;
  if (hue < 0) hue += 360;
  return { h: hue, s: saturation, l: lightness };
}

function hslToRgb({ h, s, l }) {
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const section = (((h % 360) + 360) % 360) / 60;
  const x = chroma * (1 - Math.abs((section % 2) - 1));
  let red = 0;
  let green = 0;
  let blue = 0;
  if (section < 1) [red, green, blue] = [chroma, x, 0];
  else if (section < 2) [red, green, blue] = [x, chroma, 0];
  else if (section < 3) [red, green, blue] = [0, chroma, x];
  else if (section < 4) [red, green, blue] = [0, x, chroma];
  else if (section < 5) [red, green, blue] = [x, 0, chroma];
  else [red, green, blue] = [chroma, 0, x];
  const match = l - chroma / 2;
  return { r: (red + match) * 255, g: (green + match) * 255, b: (blue + match) * 255 };
}

function luminance(hex) {
  const { r, g, b } = parseHexColor(hex);
  const linear = (value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrastRatio(foregroundHex, backgroundHex) {
  const a = luminance(foregroundHex);
  const b = luminance(backgroundHex);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function accessibleInk(baseHex, backgroundHex, direction) {
  const rgb = parseHexColor(baseHex);
  const hsl = rgbToHsl(rgb);
  const step = direction === 'darken' ? -0.02 : 0.02;
  let candidate = baseHex;
  for (let index = 0; index <= 50; index += 1) {
    candidate = rgbToHex(hslToRgb(hsl));
    if (contrastRatio(candidate, backgroundHex) >= 4.6) return candidate;
    hsl.l = Math.max(0, Math.min(1, hsl.l + step));
  }
  return direction === 'darken' ? '#000000' : '#ffffff';
}

/**
 * Derives theme-specific subject ink, surface and border from the saved colour.
 * Ink keeps a 4.6:1 contrast against the subject surface in light and dark.
 */
export function subjectColorTokens(hex) {
  const rgb = parseHexColor(hex);
  if (!rgb) return null;
  const base = rgbToHex(rgb);
  const lightBg = mixHex(base, '#fffdf9', 0.86);
  const darkBg = mixHex('#0d111a', base, 0.18);
  return {
    color: base,
    light: {
      ink: accessibleInk(base, lightBg, 'darken'),
      bg: lightBg,
      border: mixHex(base, '#fffdf9', 0.5),
    },
    dark: {
      ink: accessibleInk(base, darkBg, 'lighten'),
      bg: darkBg,
      border: mixHex('#0d111a', base, 0.52),
    },
  };
}
