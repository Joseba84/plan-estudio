import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';

import {
  DEFAULT_STATE,
  EMPTY_STATE,
  PLAN_WINDOW,
  blocksOverlap,
  buildStudyPlans,
  clone,
  contrastRatio,
  countdownLabel,
  dateOfWeekday,
  daysUntil,
  durationMinutes,
  estimateStudyHours,
  formatDuration,
  freeGapsForDay,
  generateAutoBlocks,
  generateAutoBlocksForDate,
  generateAutoBlocksForWeek,
  groupOverlapClusters,
  getBlocksForDate,
  getCalendarRange,
  getExams,
  getMonthGridDates,
  getUpcomingReminders,
  getRecurringBlocks,
  getWeekDateISOs,
  getWeekStats,
  layoutBlocks,
  liveSkippedPlanSessions,
  normalizeState,
  parseLocalDate,
  planSessionKey,
  pruneSkippedPlanSessions,
  startOfWeekDate,
  subjectColorTokens,
  toLocalDateISO,
  validateBlock,
  weekdayFromISO,
} from '../logic.js';
import {
  SharePayloadTooLargeError,
  decodeSharePayload,
  encodeSharePayload,
} from '../sharing.js';

function baseState(overrides = {}) {
  return {
    blocks: clone(DEFAULT_STATE.blocks),
    autoStudy: { ...clone(DEFAULT_STATE.autoStudy), ...(overrides.autoStudy || {}) },
    ...(overrides.blocks ? { blocks: overrides.blocks } : {}),
  };
}

test('empty state for new profiles starts without blocks or auto study', () => {
  assert.deepEqual(EMPTY_STATE.blocks, []);
  assert.equal(EMPTY_STATE.autoStudy.enabled, false);
  const normalized = normalizeState(clone(EMPTY_STATE));
  assert.deepEqual(normalized.blocks, []);
  assert.equal(normalized.autoStudy.enabled, false);
  assert.deepEqual(normalized.autoStudy.days, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(generateAutoBlocks(normalized).length, 0);
});

test('duration and formatting helpers', () => {
  assert.equal(durationMinutes({ start: '16:00', end: '17:30' }), 90);
  assert.equal(durationMinutes({ start: '18:00', end: '17:00' }), 0);
  assert.equal(formatDuration(90), '1 h 30 min');
  assert.equal(formatDuration(120), '2 h');
  assert.equal(formatDuration(45), '45 min');
  assert.equal(formatDuration(0), '0 min');
});

test('validateBlock accepts a valid block and normalizes fields', () => {
  const result = validateBlock({
    title: '  Clase particular  ',
    type: 'clase',
    subject: ' Física ',
    day: 1,
    start: '16:00',
    end: '17:30',
    location: ' Academia ',
    notes: ' Traer ejercicios ',
    date: '2027-01-10',
    auto: true,
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.block, {
    title: 'Clase particular',
    type: 'clase',
    subject: 'Física',
    day: 7,
    start: '16:00',
    end: '17:30',
    location: 'Academia',
    notes: 'Traer ejercicios',
    date: '2027-01-10',
    studyHours: null,
    seriesId: '',
    reminderMinutes: null,
    studyWindowStart: '',
    studyWindowEnd: '',
    maxDailyMinutes: null,
    studyPlan: null,
  });
});

test('validateBlock normalizes exam planning, reminder and series fields', () => {
  const result = validateBlock({
    title: 'Examen de Física',
    type: 'examen',
    subject: 'Física',
    day: 3,
    start: '09:00',
    end: '10:30',
    date: '2027-01-15',
    studyHours: '4',
    seriesId: ' serie-1 ',
    reminderMinutes: '30',
    studyWindowStart: '17:00',
    studyWindowEnd: '19:30',
    maxDailyMinutes: '90',
  });
  assert.equal(result.ok, true);
  assert.equal(result.block.seriesId, 'serie-1');
  assert.equal(result.block.reminderMinutes, 30);
  assert.equal(result.block.studyWindowStart, '17:00');
  assert.equal(result.block.studyWindowEnd, '19:30');
  assert.equal(result.block.maxDailyMinutes, 90);
  assert.equal(
    validateBlock({ title: 'X', type: 'clase', day: 1, start: '09:00', end: '10:00', reminderMinutes: 0 }).field,
    'reminderMinutes',
  );
  assert.equal(
    validateBlock({ title: 'Examen', type: 'examen', day: 1, start: '09:00', end: '10:00', date: '2027-01-15', studyWindowStart: '18:00', studyWindowEnd: '17:00' }).field,
    'studyWindowEnd',
  );
  assert.equal(
    validateBlock({ title: 'Examen', type: 'examen', day: 1, start: '09:00', end: '10:00', date: '2027-01-15', maxDailyMinutes: 10 }).field,
    'maxDailyMinutes',
  );
});

test('validateBlock rejects invalid input', () => {
  assert.equal(validateBlock({ title: '  ', type: 'clase', day: 1, start: '09:00', end: '10:00' }).field, 'title');
  assert.equal(validateBlock({ title: 'X', type: 'clase', day: 8, start: '09:00', end: '10:00' }).field, 'day');
  assert.equal(validateBlock({ title: 'X', type: 'clase', day: 1, start: '9:00', end: '10:00' }).field, 'start');
  assert.equal(validateBlock({ title: 'X', type: 'clase', day: 1, start: '10:00', end: '10:00' }).field, 'end');
  assert.equal(validateBlock({ title: 'X', type: 'clase', day: 1, start: '10:00', end: '10:05' }).field, 'end');
  assert.equal(
    validateBlock({ title: 'Examen', type: 'examen', day: 2, start: '09:00', end: '10:00', date: '2026-02-30' }).field,
    'date',
  );
  assert.equal(
    validateBlock({ title: 'Examen', type: 'examen', day: 2, start: '09:00', end: '10:00', date: '2027-01-10', studyHours: 0 }).field,
    'studyHours',
  );
  assert.equal(
    validateBlock({ title: 'Examen', type: 'examen', day: 2, start: '09:00', end: '10:00', date: '2027-01-10', studyHours: 41 }).field,
    'studyHours',
  );
  const exam = validateBlock({
    title: 'Examen',
    type: 'examen',
    day: 2,
    start: '09:00',
    end: '10:00',
    date: '2027-01-10',
    studyHours: '2.5',
  });
  assert.equal(exam.ok, true);
  assert.equal(exam.block.studyHours, 2.5);
});

test('weekend days are valid for blocks and auto study', () => {
  for (const day of [6, 7]) {
    const result = validateBlock({
      title: 'Estudiar Física',
      type: 'estudio',
      day,
      start: '16:00',
      end: '18:00',
    });
    assert.equal(result.ok, true);
    assert.equal(result.block.day, day);
  }
  const sundayExam = validateBlock({
    title: 'Examen de recuperación',
    type: 'examen',
    day: 7,
    start: '09:00',
    end: '10:30',
    date: '2027-01-10',
  });
  assert.equal(sundayExam.ok, true);
});

test('default example reserves afternoon slots for Física only on free days', () => {
  const state = baseState();
  const auto = generateAutoBlocks(state);
  assert.equal(auto.length, 6);
  assert.deepEqual(
    auto.map((block) => block.day),
    [2, 3, 4, 5, 6, 7],
  );
  for (const block of auto) {
    assert.equal(block.start, '16:00');
    assert.equal(block.end, '18:00');
    assert.equal(block.title, 'Estudiar Física');
    assert.equal(block.type, 'estudio');
    assert.equal(block.auto, true);
  }
  for (const block of state.blocks) {
    for (const autoBlock of auto) {
      if (block.day === autoBlock.day) assert.equal(blocksOverlap(block, autoBlock), false);
    }
  }
});

test('moving the Monday class frees the afternoon and reserves Monday too', () => {
  const state = baseState({
    blocks: [
      {
        id: 'clase',
        title: 'Clase particular',
        type: 'clase',
        subject: '',
        day: 1,
        start: '09:00',
        end: '10:30',
        location: '',
        notes: '',
        date: '',
      },
    ],
  });
  const auto = generateAutoBlocks(state);
  assert.deepEqual(
    auto.map((block) => block.day),
    [1, 2, 3, 4, 5, 6, 7],
  );
});

test('partial free gaps are only reserved when they are at least 45 minutes', () => {
  assert.deepEqual(freeGapsForDay(1, '16:00', '18:00', [
    { day: 1, start: '15:00', end: '16:30', type: 'clase' },
  ]), [{ day: 1, start: '16:30', end: '18:00', minutes: 90 }]);

  assert.deepEqual(freeGapsForDay(1, '16:00', '18:00', [
    { day: 1, start: '16:30', end: '17:30', type: 'clase' },
  ]), []);

  assert.deepEqual(freeGapsForDay(1, '16:00', '18:00', [
    { day: 1, start: '09:00', end: '10:00', type: 'clase' },
  ]), [{ day: 1, start: '16:00', end: '18:00', minutes: 120 }]);
});

test('activities such as training block time and reduce auto study gaps', () => {
  const state = baseState();
  const training = {
    id: 'entrenamiento',
    title: 'Entrenamiento',
    type: 'actividad',
    subject: '',
    day: 2,
    start: '16:00',
    end: '17:30',
    location: 'Gimnasio',
    notes: '',
    date: '',
  };
  state.blocks.push(training);
  const auto = generateAutoBlocks(state);
  assert.equal(auto.some((block) => block.day === 2), false);
  assert.equal(auto.length, 5); // miércoles a domingo; lunes y martes quedan ocupados
  for (const block of auto) {
    if (block.day === training.day) assert.equal(blocksOverlap(block, training), false);
  }
});

test('auto study respects disabled flag, selected days and invalid ranges', () => {
  assert.deepEqual(generateAutoBlocks(baseState({ autoStudy: { enabled: false } })), []);
  assert.deepEqual(
    generateAutoBlocks(baseState({ autoStudy: { days: [2, 4] } })).map((block) => block.day),
    [2, 4],
  );
  assert.deepEqual(generateAutoBlocks(baseState({ autoStudy: { start: '18:00', end: '16:00' } })), []);
  assert.deepEqual(generateAutoBlocks(baseState({ autoStudy: { start: '16:00', end: '16:30' } })), []);
});

test('auto blocks avoid overlapping manual blocks and use custom subject', () => {
  const state = baseState({
    blocks: [
      { id: 'a', title: 'Clase', type: 'clase', day: 2, start: '16:00', end: '17:00' },
    ],
    autoStudy: { subject: 'Matemáticas' },
  });
  const auto = generateAutoBlocks(state);
  const tuesday = auto.find((block) => block.day === 2);
  assert.equal(tuesday.start, '17:00');
  assert.equal(tuesday.end, '18:00');
  assert.equal(tuesday.title, 'Estudiar Matemáticas');
  assert.equal(auto.length, 7);
  for (const block of auto) {
    for (const manual of state.blocks) {
      if (block.day === manual.day) assert.equal(blocksOverlap(block, manual), false);
    }
  }
});

test('stats include manual and automatic blocks', () => {
  const stats = getWeekStats(baseState());
  assert.equal(stats.totalBlocks, 7);
  assert.equal(stats.fixedBlocks, 1);
  assert.equal(stats.autoBlocks, 6);
  assert.equal(stats.studyMinutes, 720);
  assert.equal(stats.totalMinutes, 810);
  assert.equal(stats.examCount, 0);
});

test('layoutBlocks places overlapping blocks in columns', () => {
  const blocks = [
    { id: 'a', start: '16:00', end: '17:00' },
    { id: 'b', start: '16:30', end: '17:30' },
    { id: 'c', start: '17:30', end: '18:00' },
  ];
  const layout = layoutBlocks(blocks);
  const a = layout.find((block) => block.id === 'a');
  const b = layout.find((block) => block.id === 'b');
  const c = layout.find((block) => block.id === 'c');
  assert.equal(a.columns, 2);
  assert.equal(b.columns, 2);
  assert.notEqual(a.column, b.column);
  assert.equal(c.columns, 1);
  assert.equal(c.column, 0);
});

test('groupOverlapClusters groups chained overlaps and keeps adjacent blocks apart', () => {
  const clusters = groupOverlapClusters([
    { id: 'a', start: '09:00', end: '10:00' },
    { id: 'b', start: '09:30', end: '10:30' },
    { id: 'c', start: '10:00', end: '11:00' },
    { id: 'd', start: '12:00', end: '13:00' },
  ]);
  assert.deepEqual(
    clusters.map((cluster) => cluster.map((block) => block.id)),
    [['a', 'b', 'c'], ['d']],
  );
  assert.deepEqual(groupOverlapClusters([]), []);
});

test('calendar range expands for early or late manual blocks', () => {
  assert.deepEqual(getCalendarRange([]), { startHour: 8, endHour: 21 });
  assert.deepEqual(
    getCalendarRange([
      { start: '07:30', end: '08:30' },
      { start: '21:00', end: '22:15' },
    ]),
    { startHour: 7, endHour: 23 },
  );
});

test('exams are sorted by date and countdown labels are in Spanish', () => {
  const state = baseState({
    blocks: [
      { id: 'e1', title: 'Sin fecha', type: 'examen', day: 4, start: '09:00', end: '10:00', date: '' },
      { id: 'e2', title: 'Física', type: 'examen', day: 2, start: '09:00', end: '10:00', date: '2026-12-24' },
      { id: 'e3', title: 'Historia', type: 'examen', day: 5, start: '11:00', end: '12:00', date: '2026-12-23' },
      { id: 'c1', title: 'Clase', type: 'clase', day: 1, start: '09:00', end: '10:00', date: '' },
    ],
  });
  const exams = getExams(state);
  assert.deepEqual(exams.map((exam) => exam.id), ['e3', 'e2', 'e1']);
  const today = new Date(2026, 11, 22);
  assert.equal(daysUntil('2026-12-24', today), 2);
  assert.equal(countdownLabel('2026-12-22', today), 'Hoy');
  assert.equal(countdownLabel('2026-12-23', today), 'Mañana');
  assert.equal(countdownLabel('2026-12-24', today), 'En 2 días');
  assert.equal(countdownLabel('2026-12-20', today), 'Hace 2 días');
});

test('normalizeState recovers from corrupt data and preserves an empty plan', () => {
  const fallback = normalizeState(null);
  assert.equal(fallback.blocks.length, 1);

  const invalid = normalizeState({ blocks: [{ title: '', day: 1, start: '09:00', end: '10:00' }] });
  assert.deepEqual(invalid.blocks, []);

  const empty = normalizeState({ blocks: [], autoStudy: { enabled: false } });
  assert.deepEqual(empty.blocks, []);
  assert.equal(empty.autoStudy.enabled, false);
  assert.equal(empty.autoStudy.subject, 'Física');

  const restored = normalizeState({
    blocks: [
      { title: 'Examen', type: 'examen', day: 3, start: '09:00', end: '10:00', date: '2027-01-15' },
    ],
    autoStudy: { days: [5, 1, 5, 9, 'x', 7], start: '15:00', end: '17:00' },
  });
  assert.equal(restored.blocks.length, 1);
  assert.ok(restored.blocks[0].id);
  assert.deepEqual(restored.autoStudy.days, [1, 5, 7]);
});

test('date helpers work with local dates, weeks and month grids', () => {
  const today = new Date(2026, 11, 22, 12, 0); // martes 22 de diciembre de 2026
  assert.equal(toLocalDateISO(today), '2026-12-22');
  assert.equal(weekdayFromISO('2026-12-22'), 2);
  assert.equal(weekdayFromISO('2026-12-27'), 7);
  assert.equal(weekdayFromISO('2026-12-28'), 1);
  assert.equal(toLocalDateISO(startOfWeekDate(today)), '2026-12-21');
  assert.deepEqual(getWeekDateISOs('2026-12-21'), [
    '2026-12-21',
    '2026-12-22',
    '2026-12-23',
    '2026-12-24',
    '2026-12-25',
    '2026-12-26',
    '2026-12-27',
  ]);
  const grid = getMonthGridDates(2026, 11);
  assert.equal(grid.length, 35);
  assert.equal(grid[0], '2026-11-30');
  assert.equal(grid[grid.length - 1], '2027-01-03');
  assert.equal(parseLocalDate('2026-02-30'), null);
});

test('dated exams only affect their own date and reduce auto study that day', () => {
  const state = baseState();
  state.blocks.push({
    id: 'examen-miercoles',
    title: 'Examen de Física',
    type: 'examen',
    subject: 'Física',
    day: 3,
    start: '16:00',
    end: '17:30',
    date: '2026-12-23',
    location: '',
    notes: '',
    studyHours: null,
  });

  assert.equal(
    getBlocksForDate(state, '2026-12-23').some((block) => block.id === 'examen-miercoles'),
    true,
  );
  assert.equal(
    getBlocksForDate(state, '2026-12-24').some((block) => block.id === 'examen-miercoles'),
    false,
  );
  assert.equal(
    getRecurringBlocks(state).some((block) => block.id === 'examen-miercoles'),
    false,
  );
  // El miércoles el examen ocupa 16:00–17:30 y solo queda un hueco de 30 min.
  assert.deepEqual(generateAutoBlocksForDate(state, '2026-12-23'), []);
  // El jueves sí se reserva la franja completa.
  assert.deepEqual(
    generateAutoBlocksForDate(state, '2026-12-24').map((block) => [block.start, block.end]),
    [['16:00', '18:00']],
  );
  // La plantilla semanal no se ve afectada por un examen de una sola fecha.
  assert.deepEqual(
    generateAutoBlocks(state)
      .filter((block) => block.day === 3)
      .map((block) => [block.start, block.end]),
    [['16:00', '18:00']],
  );
});

function oneOffActivity(overrides = {}) {
  return {
    id: 'puntual',
    title: 'Tutoría',
    type: 'actividad',
    subject: '',
    day: 3,
    start: '16:00',
    end: '17:30',
    location: '',
    notes: '',
    date: '2026-12-23',
    ...overrides,
  };
}

test('validateBlock keeps a valid date on one-off blocks and drops invalid ones', () => {
  const oneOff = validateBlock(oneOffActivity());
  assert.equal(oneOff.ok, true);
  assert.equal(oneOff.block.date, '2026-12-23');
  for (const date of ['', 'basura', '2026-02-30', undefined]) {
    const weekly = validateBlock(oneOffActivity({ date }));
    assert.equal(weekly.ok, true, `fecha ${date}`);
    assert.equal(weekly.block.date, '');
  }
  // Exams still require a valid date.
  assert.equal(validateBlock(oneOffActivity({ type: 'examen', date: '2026-02-30' })).field, 'date');
});

test('dateOfWeekday returns the weekday date inside the Monday-to-Sunday week', () => {
  assert.equal(dateOfWeekday('2026-12-22', 1), '2026-12-21');
  assert.equal(dateOfWeekday('2026-12-22', 3), '2026-12-23');
  assert.equal(dateOfWeekday('2026-12-22', 7), '2026-12-27');
  assert.equal(dateOfWeekday('2027-01-03', 1), '2026-12-28');
  assert.equal(dateOfWeekday('2026-12-28', 5), '2027-01-01');
  assert.equal(dateOfWeekday('basura', 1), '');
});

test('one-off blocks only appear on their date while weekly blocks repeat', () => {
  const state = baseState({
    blocks: [
      oneOffActivity(),
      oneOffActivity({ id: 'semanal', title: 'Clase semanal', type: 'clase', date: '', start: '09:00', end: '10:00' }),
    ],
  });
  const idsOn = (dateISO) => getBlocksForDate(state, dateISO).map((block) => block.id).sort();
  assert.deepEqual(idsOn('2026-12-23'), ['puntual', 'semanal']);
  assert.deepEqual(idsOn('2026-12-16'), ['semanal']);
  assert.deepEqual(idsOn('2026-12-30'), ['semanal']);
  assert.deepEqual(getRecurringBlocks(state).map((block) => block.id), ['semanal']);
  // The one-off activity only takes that Wednesday's free time.
  assert.deepEqual(generateAutoBlocksForDate(state, '2026-12-23'), []);
  assert.deepEqual(
    generateAutoBlocksForDate(state, '2026-12-30').map((block) => [block.start, block.end]),
    [['16:00', '18:00']],
  );
});

test('normalizeState keeps one-off dates and the shared seriesId of multi-day one-offs', () => {
  const restored = normalizeState({
    blocks: [
      oneOffActivity({ id: 'a', seriesId: 'series-x' }),
      oneOffActivity({ id: 'b', day: 5, date: '2026-12-25', seriesId: 'series-x' }),
    ],
  });
  assert.deepEqual(
    restored.blocks.map((block) => [block.id, block.day, block.date, block.seriesId]),
    [
      ['a', 3, '2026-12-23', 'series-x'],
      ['b', 5, '2026-12-25', 'series-x'],
    ],
  );
});

test('a valid date decides the weekday of imported blocks', () => {
  const restored = normalizeState({
    blocks: [
      oneOffActivity({ id: 'desalineado', day: 2, date: '2026-12-24' }),
      oneOffActivity({ id: 'examen', type: 'examen', day: 1, date: '2026-12-24' }),
      oneOffActivity({ id: 'semanal', day: 2, date: '' }),
    ],
  });
  assert.deepEqual(
    restored.blocks.map((block) => [block.id, block.day, block.date]),
    [
      ['desalineado', 4, '2026-12-24'],
      ['examen', 4, '2026-12-24'],
      ['semanal', 2, ''],
    ],
  );
});

test('auto study of a given week leaves out the slots of its one-off blocks', () => {
  const state = baseState({
    blocks: [...clone(DEFAULT_STATE.blocks), oneOffActivity({ start: '16:00', end: '18:00' })],
  });
  // The weekly template ignores one-off blocks; the week they are in does not.
  assert.equal(generateAutoBlocks(state).length, 6);
  const thisWeek = generateAutoBlocksForWeek(state, '2026-12-21');
  assert.equal(thisWeek.length, 5);
  assert.equal(thisWeek.some((block) => block.date === '2026-12-23'), false);
  assert.equal(generateAutoBlocksForWeek(state, '2026-12-28').length, 6);
});

test('one-off blocks remind once and never roll over to the next week', () => {
  const now = new Date(2026, 11, 22, 9, 0); // martes 22 dic 09:00
  const state = baseState({
    blocks: [
      oneOffActivity({ reminderMinutes: 15 }),
      oneOffActivity({ id: 'pasado', day: 1, date: '2026-12-21', reminderMinutes: 15 }),
    ],
  });
  const reminders = getUpcomingReminders(state, now);
  assert.deepEqual(
    reminders.map((reminder) => [reminder.blockId, reminder.triggerAt.getTime()]),
    [['puntual', new Date(2026, 11, 23, 15, 45).getTime()]],
  );
  // Once its date has passed, it is not moved to the following week.
  assert.deepEqual(getUpcomingReminders(state, new Date(2026, 11, 23, 18, 0)), []);
});

test('buildStudyPlans schedules study sessions in free slots before an exam', () => {
  const state = baseState();
  state.blocks.push({
    id: 'examen-fisica',
    title: 'Examen de Física',
    type: 'examen',
    subject: 'Física',
    day: 7,
    start: '09:00',
    end: '10:30',
    date: '2026-12-27',
    location: '',
    notes: '',
    studyHours: null,
  });
  const now = new Date(2026, 11, 22, 10, 0);
  const plans = buildStudyPlans(state, now);
  assert.equal(plans.length, 1);
  const plan = plans[0];
  assert.equal(plan.status, 'full');
  assert.equal(plan.automaticTarget, true);
  assert.equal(plan.targetMinutes, 240); // 5 días => 4 h estimadas
  assert.equal(plan.scheduledMinutes, 240);
  assert.equal(plan.missingMinutes, 0);
  assert.equal(plan.sessions.length, 4);
  assert.deepEqual(
    plan.sessions.map((session) => session.date),
    ['2026-12-22', '2026-12-24', '2026-12-25', '2026-12-26'],
  );
  assert.equal(plan.sessions[0].start, '10:00');
  assert.equal(plan.sessions[1].start, '09:00');
  assert.equal(plan.sessions.at(-1).kind, 'review');
  assert.equal(plan.sessions.at(-1).title, 'Repaso final · Física');

  for (const session of plan.sessions) {
    if (session.kind === 'review') {
      assert.equal(session.title, 'Repaso final · Física');
    } else {
      assert.equal(session.title, 'Estudiar Física');
    }
    assert.equal(session.minutes, 60);
    assert.ok(session.date < '2026-12-27');
    assert.ok(toMinutesSafe(session.start) < toMinutesSafe(session.end));
    const sameDayBlocks = [
      ...getBlocksForDate(state, session.date),
      ...generateAutoBlocksForDate(state, session.date),
    ];
    for (const block of sameDayBlocks) {
      const overlaps =
        toMinutesSafe(session.start) < toMinutesSafe(block.end) &&
        toMinutesSafe(block.start) < toMinutesSafe(session.end);
      assert.equal(overlaps, false, `Solape con ${block.title} el ${session.date}`);
    }
  }
});

function toMinutesSafe(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

test('exams keep their plan unless studyPlan is explicitly false', () => {
  const exam = (id, studyPlan) => ({
    id,
    title: `Examen ${id}`,
    type: 'examen',
    day: 7,
    start: '09:00',
    end: '10:30',
    date: '2026-12-27',
    ...(studyPlan === undefined ? {} : { studyPlan }),
  });
  const state = normalizeState({
    blocks: [exam('legacy'), exam('with-plan', true), exam('without-plan', false), exam('text', 'false')],
    autoStudy: { enabled: false },
  });
  assert.deepEqual(
    state.blocks.map((block) => block.studyPlan),
    [true, true, false, true],
  );

  const now = new Date(2026, 11, 22, 10, 0);
  const planned = buildStudyPlans(state, now);
  assert.deepEqual(planned.map((plan) => plan.examId).sort(), ['legacy', 'text', 'with-plan']);
  assert.ok(planned.every((plan) => plan.sessions.length > 0));
});

test('buildStudyPlans respects a manual study-hours target', () => {
  const state = baseState({
    blocks: [
      {
        id: 'examen-quimica',
        title: 'Examen de Química',
        type: 'examen',
        subject: '',
        day: 4,
        start: '09:00',
        end: '10:30',
        date: '2026-12-24',
        location: '',
        notes: '',
        studyHours: 1.5,
      },
    ],
  });
  const plan = buildStudyPlans(state, new Date(2026, 11, 22, 10, 0))[0];
  assert.equal(plan.automaticTarget, false);
  assert.equal(plan.targetMinutes, 90);
  assert.equal(plan.scheduledMinutes, 90);
  assert.equal(plan.status, 'full');
  assert.deepEqual(
    plan.sessions.map((session) => [session.date, session.start, session.end, session.minutes]),
    [
      ['2026-12-22', '10:00', '11:00', 60],
      ['2026-12-23', '09:00', '09:30', 30],
    ],
  );
  assert.equal(plan.sessions[0].title, 'Estudiar Química');
  assert.equal(plan.sessions[1].title, 'Repaso final · Química');
});

test('buildStudyPlans respects custom exam window and daily minute limit', () => {
  const state = baseState({
    blocks: [
      {
        id: 'examen-config',
        title: 'Examen de Filosofía',
        type: 'examen',
        subject: 'Filosofía',
        day: 5,
        start: '09:00',
        end: '10:30',
        date: '2026-12-26',
        location: '',
        notes: '',
        studyHours: 4,
        studyWindowStart: '16:00',
        studyWindowEnd: '19:00',
        maxDailyMinutes: 60,
      },
    ],
    autoStudy: { enabled: false },
  });
  const plan = buildStudyPlans(state, new Date(2026, 11, 22, 10, 0))[0];
  assert.equal(plan.windowStart, '16:00');
  assert.equal(plan.windowEnd, '19:00');
  assert.equal(plan.maxDailyMinutes, 60);
  assert.equal(plan.status, 'full');
  assert.equal(plan.scheduledMinutes, 240);
  // Con límite de 60 min/día se necesitan al menos 4 días distintos.
  const byDate = new Map();
  for (const session of plan.sessions) {
    byDate.set(session.date, (byDate.get(session.date) || 0) + session.minutes);
  }
  assert.equal(byDate.size >= 4, true);
  for (const [date, minutes] of byDate) {
    assert.equal(minutes <= 60, true, `${date} supera el límite diario`);
  }
  for (const session of plan.sessions) {
    assert.ok(session.start >= '16:00' && session.end <= '19:00');
  }
});

test('buildStudyPlans reports partial plans when free time is scarce', () => {
  const state = baseState({
    blocks: [
      {
        id: 'examen-manana',
        title: 'Examen de Historia',
        type: 'examen',
        subject: 'Historia',
        day: 3,
        start: '09:00',
        end: '10:00',
        date: '2026-12-23',
        location: '',
        notes: '',
        studyHours: null,
      },
    ],
  });
  const plan = buildStudyPlans(state, new Date(2026, 11, 22, 19, 30))[0];
  assert.equal(plan.automaticTarget, true);
  assert.equal(plan.targetMinutes, 120); // 1 día => 2 h
  assert.equal(plan.availableMinutes, 30);
  assert.equal(plan.scheduledMinutes, 30);
  assert.equal(plan.missingMinutes, 90);
  assert.equal(plan.status, 'partial');
  assert.deepEqual(
    plan.sessions.map((session) => [session.start, session.end]),
    [['19:30', '20:00']],
  );
});

test('buildStudyPlans handles past, today, undated and multiple exams without overlaps', () => {
  const state = baseState({
    blocks: [
      {
        id: 'pasado',
        title: 'Examen pasado',
        type: 'examen',
        subject: '',
        day: 7,
        start: '09:00',
        end: '10:00',
        date: '2026-12-20',
        location: '',
        notes: '',
        studyHours: null,
      },
      {
        id: 'hoy',
        title: 'Examen hoy',
        type: 'examen',
        subject: '',
        day: 2,
        start: '09:00',
        end: '10:00',
        date: '2026-12-22',
        location: '',
        notes: '',
        studyHours: null,
      },
      {
        id: 'sin-fecha',
        title: 'Examen sin fecha',
        type: 'examen',
        subject: '',
        day: 5,
        start: '09:00',
        end: '10:00',
        date: '',
        location: '',
        notes: '',
        studyHours: null,
      },
      {
        id: 'primero',
        title: 'Examen de Lengua',
        type: 'examen',
        subject: 'Lengua',
        day: 4,
        start: '09:00',
        end: '10:00',
        date: '2026-12-24',
        location: '',
        notes: '',
        studyHours: 2,
      },
      {
        id: 'segundo',
        title: 'Examen de Biología',
        type: 'examen',
        subject: 'Biología',
        day: 5,
        start: '09:00',
        end: '10:00',
        date: '2026-12-25',
        location: '',
        notes: '',
        studyHours: 2,
      },
    ],
  });
  const plans = buildStudyPlans(state, new Date(2026, 11, 22, 10, 0));
  const byId = Object.fromEntries(plans.map((plan) => [plan.examId, plan]));
  assert.equal(byId.pasado.status, 'past');
  assert.equal(byId.hoy.status, 'today');
  assert.equal(byId['sin-fecha'].status, 'no-date');
  assert.equal(byId.primero.status, 'full');
  assert.equal(byId.segundo.status, 'full');
  assert.equal(byId.segundo.scheduledMinutes, 120);

  const allSessions = plans.flatMap((plan) => plan.sessions);
  for (let i = 0; i < allSessions.length; i += 1) {
    for (let j = i + 1; j < allSessions.length; j += 1) {
      const a = allSessions[i];
      const b = allSessions[j];
      if (a.date !== b.date) continue;
      const overlaps =
        toMinutesSafe(a.start) < toMinutesSafe(b.end) &&
        toMinutesSafe(b.start) < toMinutesSafe(a.end);
      assert.equal(overlaps, false, `Solape entre sesiones el ${a.date}`);
    }
  }
  assert.equal(estimateStudyHours(8), 6);
  assert.equal(estimateStudyHours(1), 2);
  assert.equal(estimateStudyHours(30), 8);
  assert.equal(PLAN_WINDOW.start, '09:00');
});

test('skipped automatic study date removes the suggestion only that day', () => {
  const state = baseState();
  const wednesday = '2026-12-23';
  const thursday = '2026-12-24';
  assert.equal(generateAutoBlocksForDate(state, wednesday).length > 0, true);

  const skipped = normalizeState({
    ...state,
    skippedAutoDates: [wednesday, 'fecha-mala', wednesday],
  });
  assert.deepEqual(skipped.skippedAutoDates, [wednesday]);
  assert.deepEqual(generateAutoBlocksForDate(skipped, wednesday), []);
  assert.equal(generateAutoBlocksForDate(skipped, thursday).length > 0, true);
  // La plantilla semanal genérica no cambia; solo se omite esa fecha concreta.
  assert.equal(generateAutoBlocks(skipped).filter((block) => block.day === 3).length, 1);
});

test('skipped exam plan sessions reduce the plan and can be restored', () => {
  const state = baseState();
  state.blocks.push({
    id: 'examen-fisica',
    title: 'Examen de Física',
    type: 'examen',
    subject: 'Física',
    day: 7,
    start: '09:00',
    end: '10:30',
    date: '2026-12-27',
    location: '',
    notes: '',
    studyHours: null,
  });
  const now = new Date(2026, 11, 22, 10, 0);
  const original = buildStudyPlans(state, now)[0];
  const skippedSession = original.sessions[0];
  const key = planSessionKey('examen-fisica', skippedSession.date, skippedSession.start);

  const withSkipped = {
    ...state,
    skippedPlanSessions: [key, 'otra|clave|9:00'],
  };
  const partial = buildStudyPlans(withSkipped, now)[0];
  assert.equal(partial.sessions.length, original.sessions.length - 1);
  assert.equal(partial.skippedSessionCount, 1);
  assert.equal(partial.skippedMinutes, skippedSession.minutes);
  assert.equal(partial.scheduledMinutes, original.scheduledMinutes - skippedSession.minutes);
  assert.equal(partial.status, 'partial');
  assert.equal(
    partial.sessions.some(
      (session) =>
        planSessionKey('examen-fisica', session.date, session.start) === key,
    ),
    false,
  );

  const restoredState = normalizeState({
    ...state,
    skippedPlanSessions: ['clave-mala'],
  });
  const restored = buildStudyPlans(restoredState, now)[0];
  assert.equal(restored.sessions.length, original.sessions.length);
  assert.equal(restored.status, 'full');
  assert.equal(restored.skippedSessionCount, 0);
});

test('pruneSkippedPlanSessions drops stale keys when an exam is rescheduled or deleted', () => {
  const exam = {
    id: 'ex1',
    title: 'Examen de Química',
    type: 'examen',
    subject: 'Química',
    day: 3,
    start: '09:00',
    end: '10:30',
    date: '2026-12-30',
    location: '',
    notes: '',
    studyHours: 2,
    studyWindowStart: '09:00',
    studyWindowEnd: '16:00',
    maxDailyMinutes: 60,
  };
  const otherKey = 'ex2|2026-12-23|10:00';
  const keys = ['ex1|2026-12-23|09:00', 'ex1|2026-12-24|09:00', otherKey];

  // Creating a block or editing fields that do not move the plan keeps the keys.
  assert.deepEqual(pruneSkippedPlanSessions(keys, null, exam), keys);
  assert.deepEqual(
    pruneSkippedPlanSessions(keys, exam, { ...exam, title: 'Final', start: '11:00', end: '12:00', notes: 'x' }),
    keys,
  );
  // Any plan input change drops only this exam's keys.
  for (const change of [
    { date: '2027-01-08' },
    { studyWindowStart: '10:00' },
    { studyWindowEnd: '18:00' },
    { studyHours: 3 },
    { maxDailyMinutes: 90 },
    { type: 'clase' },
  ]) {
    assert.deepEqual(
      pruneSkippedPlanSessions(keys, exam, { ...exam, ...change }),
      [otherKey],
      JSON.stringify(change),
    );
  }
  // Deleting the exam.
  assert.deepEqual(pruneSkippedPlanSessions(keys, exam), [otherKey]);
  assert.deepEqual(pruneSkippedPlanSessions(undefined, exam), []);

  // Without pruning, a key from the old date can hide a session of the new plan.
  const now = new Date(2026, 11, 22, 8, 0);
  const autoStudy = { ...DEFAULT_STATE.autoStudy, enabled: false };
  const first = buildStudyPlans({ blocks: [exam], autoStudy }, now)[0].sessions[0];
  const key = planSessionKey('ex1', first.date, first.start);
  const moved = { ...exam, date: '2027-01-06', day: 3 };
  const stale = buildStudyPlans({ blocks: [moved], autoStudy, skippedPlanSessions: [key] }, now)[0];
  assert.equal(stale.skippedSessionCount, 1);
  const pruned = pruneSkippedPlanSessions([key], exam, moved);
  const clean = buildStudyPlans({ blocks: [moved], autoStudy, skippedPlanSessions: pruned }, now)[0];
  assert.equal(clean.skippedSessionCount, 0);
  assert.equal(clean.sessions.length, stale.sessions.length + 1);
});

test('liveSkippedPlanSessions drops keys orphaned by changes to other blocks', () => {
  const now = new Date(2026, 11, 22, 8, 0);
  const exam = {
    id: 'ex1',
    title: 'Examen de Química',
    type: 'examen',
    subject: 'Química',
    day: 3,
    start: '09:00',
    end: '10:30',
    date: '2026-12-30',
    location: '',
    notes: '',
    studyHours: 2,
    studyWindowStart: '16:00',
    studyWindowEnd: '18:00',
    maxDailyMinutes: 60,
  };
  const autoStudy = { ...DEFAULT_STATE.autoStudy, enabled: false };
  const first = buildStudyPlans({ blocks: [exam], autoStudy }, now)[0].sessions[0];
  const key = planSessionKey('ex1', first.date, first.start);
  const skipped = [key, 'examen-borrado|2026-12-23|10:00'];

  // Keys of deleted exams go; the key of a session still planned stays.
  assert.deepEqual(liveSkippedPlanSessions({ blocks: [exam], autoStudy, skippedPlanSessions: skipped }, now), [key]);

  // A new class over that slot moves the session, so its key is orphaned.
  const busy = {
    id: 'clase-nueva',
    title: 'Clase nueva',
    type: 'clase',
    subject: '',
    day: weekdayFromISO(first.date),
    start: '16:00',
    end: '18:00',
    location: '',
    notes: '',
  };
  const changed = { blocks: [exam, busy], autoStudy, skippedPlanSessions: skipped };
  assert.deepEqual(liveSkippedPlanSessions(changed, now), []);
  const plan = buildStudyPlans(changed, now)[0];
  assert.equal(plan.skippedSessionCount, 0);
  assert.deepEqual(plan.skippedKeys, []);
});

test('normalizeState caps free texts and long ids without dropping blocks', () => {
  const normalized = normalizeState({
    blocks: [
      {
        id: 'x'.repeat(101),
        title: 'Clase',
        type: 'clase',
        subject: 's'.repeat(50),
        day: 1,
        start: '10:00',
        end: '11:00',
        location: 'l'.repeat(80),
        notes: 'n'.repeat(400),
      },
      {
        id: 'block-ok',
        title: 'Estudio',
        type: 'estudio',
        subject: ' Física ',
        day: 2,
        start: '10:00',
        end: '11:00',
        location: 'Casa',
        notes: 'Repasar',
      },
    ],
  });
  assert.equal(normalized.blocks.length, 2);
  const [long, regular] = normalized.blocks;
  assert.notEqual(long.id, 'x'.repeat(101));
  assert.ok(long.id.length <= 100);
  assert.equal(long.subject.length, 40);
  assert.equal(long.location.length, 60);
  assert.equal(long.notes.length, 300);
  assert.equal(regular.id, 'block-ok');
  assert.equal(regular.subject, 'Física');
  assert.equal(regular.location, 'Casa');
  assert.equal(regular.notes, 'Repasar');
});

test('normalizeState migrates v1 data and preserves subject styles', () => {
  const migrated = normalizeState({
    blocks: [],
    autoStudy: { enabled: false },
    subjectStyles: {
      Física: { color: '#3b6ea5', tag: 'Examen' },
      '  ': { color: '#ffffff' },
      Química: { color: 'no-es-color', tag: '  Lab  ' },
      Historia: { color: '#112233', tag: '' },
    },
  });
  assert.equal(migrated.schemaVersion, 3);
  assert.deepEqual(migrated.subjectStyles, {
    Física: { color: '#3b6ea5', tag: 'Examen' },
    Química: { color: '', tag: 'Lab' },
    Historia: { color: '#112233', tag: '' },
  });
});

test('getUpcomingReminders calculates recurring, exam and daily reminders', () => {
  const now = new Date(2026, 11, 22, 9, 0); // martes 22 dic 09:00
  const state = baseState({
    blocks: [
      {
        id: 'clase-recordatorio',
        title: 'Clase de Física',
        type: 'clase',
        subject: 'Física',
        day: 2, // mismo día, a las 10:00
        start: '10:00',
        end: '11:00',
        location: 'Aula 2',
        reminderMinutes: 15,
      },
      {
        id: 'examen-recordatorio',
        title: 'Examen de Historia',
        type: 'examen',
        subject: 'Historia',
        day: 3,
        start: '09:00',
        end: '10:30',
        date: '2026-12-24',
        reminderMinutes: 1440,
      },
      {
        id: 'sin-recordatorio',
        title: 'Sin aviso',
        type: 'estudio',
        subject: '',
        day: 4,
        start: '12:00',
        end: '13:00',
        reminderMinutes: null,
      },
    ],
  });
  const reminders = getUpcomingReminders(state, now);
  assert.equal(reminders.length, 2);
  assert.equal(reminders[0].blockId, 'clase-recordatorio');
  assert.equal(reminders[0].triggerAt.getTime(), new Date(2026, 11, 22, 9, 45).getTime());
  assert.match(reminders[0].body, /Empieza en 15 min/);
  assert.match(reminders[0].body, /Aula 2/);
  assert.equal(reminders[1].blockId, 'examen-recordatorio');
  assert.equal(reminders[1].triggerAt.getTime(), new Date(2026, 11, 23, 9, 0).getTime());
  assert.match(reminders[1].body, /Es mañana/);

  // Un aviso cuyo disparo ya pasó no se devuelve hasta la próxima semana.
  const later = getUpcomingReminders(state, new Date(2026, 11, 22, 9, 50));
  const laterClass = later.find((reminder) => reminder.blockId === 'clase-recordatorio');
  assert.equal(laterClass.eventAt.getTime(), new Date(2026, 11, 29, 10, 0).getTime());
});

test('share payload round-trips a plan with profile name, accents and dates', async () => {
  const sharedState = {
    blocks: [
      {
        id: 'clase-1',
        title: 'Clase de Física — repaso',
        type: 'clase',
        subject: 'Física',
        day: 2,
        start: '16:00',
        end: '17:30',
        location: 'Academia Ñ',
        notes: 'Traer ejercicios',
        date: '',
        studyHours: null,
      },
      {
        id: 'examen-1',
        title: 'Examen de Historia',
        type: 'examen',
        subject: 'Historia',
        day: 5,
        start: '09:00',
        end: '10:30',
        location: 'Aula 3',
        notes: '',
        date: '2027-01-15',
        studyHours: 4.5,
        studyPlan: false,
      },
      {
        id: 'examen-2',
        title: 'Examen de Latín',
        type: 'examen',
        day: 5,
        start: '09:00',
        end: '10:00',
        date: '2027-01-15',
        studyPlan: 'false',
      },
    ],
    autoStudy: {
      enabled: true,
      subject: 'Matemáticas',
      days: [1, 3, 5, 7],
      start: '15:00',
      end: '17:00',
    },
  };

  const payload = await encodeSharePayload('Perfil de Ana', sharedState);
  assert.equal(payload.includes('+'), false);
  assert.equal(payload.includes('/'), false);
  assert.equal(payload.includes('='), false);
  assert.match(payload, /^[uz]\./);

  const decoded = await decodeSharePayload(payload);
  assert.equal(decoded.profileName, 'Perfil de Ana');
  assert.deepEqual(decoded.state, normalizeState(sharedState));
  // An exam without a plan keeps it off; a malformed flag falls back to on.
  assert.deepEqual(
    decoded.state.blocks.map((block) => block.studyPlan),
    [null, false, true],
  );
});

test('share payload handles empty plans and rejects invalid payloads', async () => {
  const emptyState = { blocks: [], autoStudy: { ...DEFAULT_STATE.autoStudy, enabled: false } };
  const payload = await encodeSharePayload('  Plan vacío  ', emptyState);
  const decoded = await decodeSharePayload(payload);
  assert.equal(decoded.profileName, 'Plan vacío');
  assert.deepEqual(decoded.state.blocks, []);
  assert.equal(decoded.state.autoStudy.enabled, false);

  const longName = await encodeSharePayload('x'.repeat(60), emptyState);
  assert.equal((await decodeSharePayload(longName)).profileName.length, 24);

  await assert.rejects(() => decodeSharePayload(''), /inválido/);
  await assert.rejects(() => decodeSharePayload('u.'), /inválido/);
  await assert.rejects(() => decodeSharePayload('x.abc'), /soportado/);
  await assert.rejects(() => decodeSharePayload('u.%%%'), /inválido/);
  await assert.rejects(
    () => decodeSharePayload('u.' + Buffer.from('{"v":2}').toString('base64url')),
    /inválido/,
  );
});

test('share payload rejects links that inflate beyond 256 KB', async () => {
  const json = JSON.stringify({ v: 1, name: 'Grande', plan: { blocks: [], padding: 'a'.repeat(300 * 1024) } });
  const payload = `z.${zlib.deflateRawSync(Buffer.from(json)).toString('base64url')}`;
  assert.ok(payload.length < 50000);
  await assert.rejects(() => decodeSharePayload(payload), (error) => {
    assert.ok(error instanceof SharePayloadTooLargeError);
    assert.match(error.message, /demasiado grande/);
    return true;
  });

  // Just under the limit still decodes.
  const fits = JSON.stringify({ v: 1, name: 'Justo', plan: { blocks: [], padding: 'a'.repeat(200 * 1024) } });
  const fitsPayload = `z.${zlib.deflateRawSync(Buffer.from(fits)).toString('base64url')}`;
  assert.equal((await decodeSharePayload(fitsPayload)).profileName, 'Justo');
});

test('share links are refused when they could not be opened again', async () => {
  const autoStudy = { ...DEFAULT_STATE.autoStudy, enabled: false };
  const studyBlock = (index, notes) => ({
    id: `b${index}`,
    title: 'Bloque',
    type: 'estudio',
    day: (index % 7) + 1,
    start: '10:00',
    end: '11:00',
    notes,
  });
  const refused = (error) => {
    assert.ok(error instanceof SharePayloadTooLargeError);
    assert.match(error.message, /demasiado grande para compartirlo/);
    return true;
  };

  // More than 256 KB of JSON.
  const big = { blocks: Array.from({ length: 700 }, (_, i) => studyBlock(i, 'n'.repeat(300))), autoStudy };
  await assert.rejects(() => encodeSharePayload('Grande', big), refused);

  // Under 256 KB, but too random to compress below the 50,000-character link cap.
  let seed = 7;
  const noise = () =>
    Array.from({ length: 300 }, () => {
      seed = (seed * 16807) % 2147483647;
      return (seed % 36).toString(36);
    }).join('');
  const noisy = { blocks: Array.from({ length: 300 }, (_, i) => studyBlock(i, noise())), autoStudy };
  assert.ok(JSON.stringify(normalizeState(noisy)).length < 256 * 1024);
  await assert.rejects(() => encodeSharePayload('Ruido', noisy), refused);

  // A regular plan still produces a link that opens.
  const payload = await encodeSharePayload('Normal', clone(DEFAULT_STATE));
  assert.equal((await decodeSharePayload(payload)).profileName, 'Normal');
});

test('subject colour tokens derive readable ink and surfaces for both themes', () => {
  const palette = ['#ff0000', '#0057ff', '#ffaa00', '#00c853', '#8e44ad', '#ff5500', '#f4f0e8'];
  for (const color of palette) {
    const tokens = subjectColorTokens(color);
    assert.equal(tokens.color, color.toLowerCase());
    assert.ok(contrastRatio(tokens.light.ink, tokens.light.bg) >= 4.5, `${color} light ink`);
    assert.ok(contrastRatio(tokens.dark.ink, tokens.dark.bg) >= 4.5, `${color} dark ink`);
    assert.notEqual(tokens.light.ink, tokens.light.bg);
    assert.notEqual(tokens.dark.ink, tokens.dark.bg);
  }
  // A dark subject surface is tinted, not the same pale surface as in light mode.
  const red = subjectColorTokens('#ff0000');
  assert.notEqual(red.light.bg, red.dark.bg);
  assert.notEqual(red.light.ink, red.dark.ink);

  // Bright input colours stay readable on dark and are darkened on light.
  assert.equal(subjectColorTokens('#ffffff').light.ink, '#707070');
  assert.equal(subjectColorTokens('#000000').dark.ink, '#808080');

  assert.equal(subjectColorTokens('not-a-colour'), null);
  assert.equal(subjectColorTokens(''), null);
});

test('contrastRatio follows WCAG contrast for known pairs', () => {
  assert.ok(Math.abs(contrastRatio('#000000', '#ffffff') - 21) < 0.01);
  assert.ok(Math.abs(contrastRatio('#ffffff', '#000000') - 21) < 0.01);
  assert.ok(Math.abs(contrastRatio('#2f5b4f', '#fffdf9') - 7.57) < 0.05);
  assert.equal(contrastRatio('#777777', '#777777'), 1);
});
