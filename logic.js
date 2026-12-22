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

export const EMPTY_STATE = {
  blocks: [],
  autoStudy: { ...DEFAULT_AUTO, enabled: false, days: [...DEFAULT_AUTO.days] },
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
      studyHours: null,
    },
  ],
  autoStudy: { ...DEFAULT_AUTO, days: [...DEFAULT_AUTO.days] },
};

export const PLAN_WINDOW = {
  start: '09:00',
  end: '21:00',
  startMinutes: 9 * 60,
  endMinutes: 21 * 60,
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
  const rawHours = input?.studyHours;
  const hasHours =
    type === 'examen' &&
    rawHours !== null &&
    rawHours !== undefined &&
    !(typeof rawHours === 'string' && rawHours.trim() === '');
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
    studyHours: hasHours ? Number(rawHours) : null,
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

/**
 * Builds study plans for all exams. Sessions are placed into free slots
 * (respecting classes, activities, automatic study and other exams) before
 * each exam date. Earlier exams get priority for shared free time.
 */
export function buildStudyPlans(state, now = new Date()) {
  const exams = getExams(state);
  const extraBusy = [];
  const plans = [];
  const todayISO = toLocalDateISO(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  for (const exam of exams) {
    const base = {
      examId: exam.id,
      examTitle: exam.title,
      subject: exam.subject || '',
      examDate: exam.date || '',
      examStart: exam.start,
      examEnd: exam.end,
      sessions: [],
      targetMinutes: 0,
      availableMinutes: 0,
      scheduledMinutes: 0,
      missingMinutes: 0,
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
      let dayStart = PLAN_WINDOW.startMinutes;
      if (dateISO === todayISO) {
        dayStart = Math.max(dayStart, ceilToStep(nowMinutes, 15));
      }
      const intervals = freeIntervalsInWindow(
        dayStart,
        PLAN_WINDOW.endMinutes,
        busyIntervals,
      );
      return { date: dateISO, intervals };
    });

    const availableMinutes = dayData.reduce(
      (sum, day) => sum + day.intervals.reduce((daySum, [a, b]) => daySum + (b - a), 0),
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
    const candidateIndices = [];
    dayData.forEach((day, index) => {
      if (day.intervals.some((interval) => usableMinutes(interval) >= 30)) {
        candidateIndices.push(index);
      }
    });

    const sessions = [];
    const allocatedPerDay = new Array(dayData.length).fill(0);
    const MAX_SESSIONS_PER_DAY = 3;
    const estimatedSessions = Math.max(1, Math.ceil(targetMinutes / 60));
    let remaining = targetMinutes;

    for (
      let sessionIndex = 0;
      sessionIndex < estimatedSessions && remaining >= 30;
      sessionIndex += 1
    ) {
      const candidateCount = candidateIndices.length;
      if (candidateCount === 0) break;
      const preferredPosition =
        estimatedSessions === 1
          ? candidateCount - 1
          : Math.round(
              (sessionIndex * (candidateCount - 1)) /
                Math.max(1, estimatedSessions - 1),
            );

      let placed = false;
      for (let offset = 0; offset < candidateCount && !placed; offset += 1) {
        const positions =
          offset === 0 ? [preferredPosition] : [preferredPosition + offset, preferredPosition - offset];
        for (const position of positions) {
          if (position < 0 || position >= candidateCount) continue;
          const dayIndex = candidateIndices[position];
          if (allocatedPerDay[dayIndex] >= MAX_SESSIONS_PER_DAY) continue;
          const intervals = remainingIntervals[dayIndex];

          for (let intervalIndex = 0; intervalIndex < intervals.length; intervalIndex += 1) {
            const [a, b] = intervals[intervalIndex];
            const alignedStart = ceilToStep(a, 15);
            const alignedEnd = floorToStep(b, 15);
            const capacity = alignedEnd - alignedStart;
            if (capacity < 30) continue;

            const desired = Math.min(60, remaining);
            const duration = Math.min(
              desired,
              floorToStep(capacity, 15),
            );
            if (duration < 30) continue;

            const end = alignedStart + duration;
            sessions.push({
              date: dayData[dayIndex].date,
              day: weekdayFromISO(dayData[dayIndex].date),
              start: fromMinutes(alignedStart),
              end: fromMinutes(end),
              minutes: duration,
              title: examStudyTitle(exam),
              examId: exam.id,
              subject: exam.subject || '',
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
            allocatedPerDay[dayIndex] += 1;
            remaining -= duration;
            placed = true;
            break;
          }
          if (placed) break;
        }
      }
      if (!placed) break;
    }

    sessions.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        toMinutes(a.start) - toMinutes(b.start),
    );
    const scheduledMinutes = sessions.reduce(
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
      status,
    });
  }

  return plans;
}

/* ---------- Compartir plan (enlace autocontenido) ---------- */

function bytesToBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error('Enlace de plan inválido');
  }
  const base64 =
    value.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function deflateBytes(bytes) {
  if (typeof CompressionStream !== 'function') return null;
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function inflateBytes(bytes) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('Este navegador no puede abrir planes comprimidos');
  }
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodeSharePayload(profileName, planState) {
  const normalized = normalizeState(planState);
  const data = {
    v: 1,
    name: normalizeProfileNameForShare(profileName),
    plan: normalized,
  };
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  try {
    const compressed = await deflateBytes(bytes);
    if (compressed && compressed.length < bytes.length) {
      return `z.${bytesToBase64Url(compressed)}`;
    }
  } catch {
    // Si el navegador no comprime, se usa el formato sin comprimir.
  }
  return `u.${bytesToBase64Url(bytes)}`;
}

function normalizeProfileNameForShare(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
}

export async function decodeSharePayload(payload) {
  if (typeof payload !== 'string' || payload.length === 0 || payload.length > 50000) {
    throw new Error('Enlace de plan inválido');
  }
  const dotIndex = payload.indexOf('.');
  if (dotIndex <= 0) throw new Error('Enlace de plan inválido');
  const mode = payload.slice(0, dotIndex);
  const encoded = payload.slice(dotIndex + 1);
  if (!encoded) throw new Error('Enlace de plan inválido');

  let bytes = base64UrlToBytes(encoded);
  if (mode === 'z') bytes = await inflateBytes(bytes);
  else if (mode !== 'u') throw new Error('Formato de plan no soportado');

  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('Enlace de plan inválido');
  }
  if (
    !parsed ||
    parsed.v !== 1 ||
    !parsed.plan ||
    typeof parsed.plan !== 'object' ||
    !Array.isArray(parsed.plan.blocks)
  ) {
    throw new Error('Enlace de plan inválido');
  }

  return {
    profileName: normalizeProfileNameForShare(parsed.name) || 'Plan compartido',
    state: normalizeState(parsed.plan),
  };
}
