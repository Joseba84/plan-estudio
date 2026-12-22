import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_STATE,
  blocksOverlap,
  clone,
  countdownLabel,
  daysUntil,
  durationMinutes,
  formatDuration,
  freeGapsForDay,
  generateAutoBlocks,
  getCalendarRange,
  getExams,
  getWeekStats,
  layoutBlocks,
  normalizeState,
  validateBlock,
} from '../logic.js';

function baseState(overrides = {}) {
  return {
    blocks: clone(DEFAULT_STATE.blocks),
    autoStudy: { ...clone(DEFAULT_STATE.autoStudy), ...(overrides.autoStudy || {}) },
    ...(overrides.blocks ? { blocks: overrides.blocks } : {}),
  };
}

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
    day: 1,
    start: '16:00',
    end: '17:30',
    location: 'Academia',
    notes: 'Traer ejercicios',
    date: '',
  });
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
