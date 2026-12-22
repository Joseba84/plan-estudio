import {
  BLOCK_TYPES,
  DAYS,
  DEFAULT_AUTO,
  DEFAULT_STATE,
  MIN_AUTO_MINUTES,
  clone,
  countdownLabel,
  dayById,
  durationMinutes,
  formatDuration,
  formatTimeRange,
  fromMinutes,
  generateAutoBlocks,
  getCalendarRange,
  getDisplayBlocks,
  getExams,
  getWeekStats,
  isTime,
  isValidDateISO,
  layoutBlocks,
  normalizeState,
  toMinutes,
  validateBlock,
} from './logic.js';

const STORAGE_KEY = 'plan-estudio-v1';
const HOUR_PX = 60; // Keep in sync with --hour-height in styles.css

const TYPE_ICONS = {
  clase: 'i-grad',
  examen: 'i-exam',
  actividad: 'i-flag',
  estudio: 'i-book',
};

const TYPE_PLACEHOLDERS = {
  clase: 'Ej. Clase particular',
  examen: 'Ej. Examen de Física',
  actividad: 'Ej. Entrenamiento',
  estudio: 'Ej. Repasar tema 3',
};

const TYPE_HINTS = {
  clase: 'Clases y clases particulares con horario fijo.',
  examen: 'Exámenes; puedes añadir la fecha para ver la cuenta atrás.',
  actividad:
    'Eventos que no son de estudio (entrenamiento, gimnasio, recados…). Ocupan tiempo y te ayudan a ver tu disponibilidad real.',
  estudio: 'Sesiones de estudio o repaso que quieres reservar.',
};

const $ = (selector) => document.querySelector(selector);

const calendar = $('#calendar');
const weekStats = $('#weekStats');
const autoEnabled = $('#autoEnabled');
const autoBody = $('#autoBody');
const autoSubject = $('#autoSubject');
const autoDays = $('#autoDays');
const autoStart = $('#autoStart');
const autoEnd = $('#autoEnd');
const autoNote = $('#autoNote');
const examList = $('#examList');
const examCount = $('#examCount');
const addBtn = $('#addBtn');
const addExamBtn = $('#addExamBtn');
const printBtn = $('#printBtn');
const resetBtn = $('#resetBtn');
const toast = $('#toast');

const blockDialog = $('#blockDialog');
const blockForm = $('#blockForm');
const dialogEyebrow = $('#dialogEyebrow');
const dialogTitle = $('#dialogTitle');
const typeOptions = $('#typeOptions');
const typeHint = $('#typeHint');
const fTitle = $('#fTitle');
const fSubject = $('#fSubject');
const fDay = $('#fDay');
const fStart = $('#fStart');
const fEnd = $('#fEnd');
const fDate = $('#fDate');
const examDateField = $('#examDateField');
const fLocation = $('#fLocation');
const fNotes = $('#fNotes');
const formError = $('#formError');
const deleteBlockBtn = $('#deleteBlockBtn');
const closeDialogBtn = $('#closeDialog');
const cancelBtn = $('#cancelBtn');
const saveBtn = $('#saveBtn');

let editingId = null;
let toastTimer = null;

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeState(clone(DEFAULT_STATE));
    return normalizeState(JSON.parse(raw));
  } catch {
    return normalizeState(clone(DEFAULT_STATE));
  }
}

let state = loadState();

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    showToast('No se pudo guardar en este navegador');
    return false;
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `block-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function getTodayWeekday() {
  const jsDay = new Date().getDay();
  return jsDay === 0 ? 7 : jsDay;
}

function formatShortDate(dateISO) {
  if (!isValidDateISO(dateISO)) return '';
  const [year, month, day] = dateISO.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const monthName = new Intl.DateTimeFormat('es-ES', { month: 'short' })
    .format(date)
    .replace('.', '');
  return `${day} ${monthName}`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2200);
}

/* ---------- Calendar ---------- */

function renderCalendar() {
  const displayed = getDisplayBlocks(state);
  const range = getCalendarRange(displayed);
  const totalHours = range.endHour - range.startHour;
  const todayId = getTodayWeekday();
  const blocksByDay = new Map(DAYS.map((day) => [day.id, []]));

  for (const block of displayed) {
    if (blocksByDay.has(block.day)) blocksByDay.get(block.day).push(block);
  }

  calendar.style.setProperty('--total-hours', String(totalHours));

  let html = '<div class="calendar-head"><div class="gutter-head" aria-hidden="true"></div>';

  for (const day of DAYS) {
    const count = blocksByDay.get(day.id).length;
    const isToday = day.id === todayId;
    const isWeekend = day.id >= 6;
    const countLabel =
      count === 0 ? 'Sin bloques' : `${count} ${count === 1 ? 'bloque' : 'bloques'}`;
    html += `
      <div class="day-head${isToday ? ' is-today' : ''}${isWeekend ? ' is-weekend' : ''}">
        <span class="day-head-name">${day.name}${isToday ? '<span class="today-pill">Hoy</span>' : ''}</span>
        <span class="day-head-meta">${countLabel}</span>
      </div>`;
  }

  html += '</div><div class="calendar-body">';
  html += '<div class="time-gutter" aria-hidden="true">';

  for (let hour = range.startHour; hour <= range.endHour; hour += 1) {
    const top = (hour - range.startHour) * HOUR_PX;
    let positionClass = '';
    if (hour === range.startHour) positionClass = ' time-label--first';
    else if (hour === range.endHour) positionClass = ' time-label--last';
    html += `<span class="time-label${positionClass}" style="top:${top}px">${String(hour).padStart(2, '0')}:00</span>`;
  }

  html += '</div>';

  for (const day of DAYS) {
    const laidOut = layoutBlocks(blocksByDay.get(day.id));
    const isToday = day.id === todayId;
    const isWeekend = day.id >= 6;
    html += `<div class="day-col${isToday ? ' is-today' : ''}${isWeekend ? ' is-weekend' : ''}" data-day="${day.id}" role="group" aria-label="${day.name}">`;
    if (laidOut.length === 0) {
      html += '<span class="day-empty">Hueco libre</span>';
    }
    for (const block of laidOut) {
      html += renderBlock(block, range);
    }
    html += '</div>';
  }

  html += '</div>';
  calendar.innerHTML = html;
}

function renderBlock(block, range) {
  const pxPerMinute = HOUR_PX / 60;
  const start = toMinutes(block.start);
  const rangeStart = range.startHour * 60;
  const top = (start - rangeStart) * pxPerMinute;
  const minutes = Math.max(durationMinutes(block), 1);
  const height = Math.max(minutes * pxPerMinute, 22);

  let sizeClass = '';
  if (minutes <= 35) sizeClass = ' block--tiny';
  else if (minutes <= 55) sizeClass = ' block--short';

  const autoClass = block.auto ? ' block--auto' : '';
  const iconId = block.auto ? 'i-sparkles' : TYPE_ICONS[block.type] || 'i-book';

  const metaParts = [];
  if (block.auto) {
    metaParts.push('Hueco libre');
  } else {
    if (block.subject) metaParts.push(block.subject);
    if (block.location) metaParts.push(block.location);
    if (block.type === 'examen' && isValidDateISO(block.date)) {
      metaParts.push(formatShortDate(block.date));
    }
  }
  const meta = metaParts.join(' · ');

  const typeLabel = BLOCK_TYPES[block.type]?.label || 'Bloque';
  const ariaLabel = `${typeLabel}: ${block.title}. ${dayById(block.day).name}, de ${block.start} a ${block.end}.${
    block.auto ? ' Sugerencia automática; pulsa para fijarla como bloque.' : ' Pulsa para editar.'
  }`;

  return `
    <button
      type="button"
      class="block block--${block.type}${autoClass}${sizeClass}"
      data-block-id="${escapeHtml(block.id)}"
      data-auto="${block.auto ? 'true' : 'false'}"
      style="--top:${top};--height:${height};--col:${block.column};--cols:${block.columns}"
      aria-label="${escapeHtml(ariaLabel)}"
      title="${escapeHtml(ariaLabel)}"
    >
      <span class="block-head">
        <svg class="icon block-icon" aria-hidden="true"><use href="#${iconId}"></use></svg>
        <span class="block-title">${escapeHtml(block.title)}</span>
      </span>
      <span class="block-time">${formatTimeRange(block.start, block.end)}</span>
      ${meta ? `<span class="block-meta">${escapeHtml(meta)}</span>` : ''}
    </button>`;
}

function renderStats() {
  const stats = getWeekStats(state);
  const blockWord = stats.totalBlocks === 1 ? 'bloque' : 'bloques';
  const examWord = stats.examCount === 1 ? 'examen' : 'exámenes';
  weekStats.innerHTML = `
    <span class="stat-chip"><strong>${stats.totalBlocks}</strong> ${blockWord}</span>
    <span class="stat-chip"><strong>${formatDuration(stats.totalMinutes)}</strong> en total</span>
    <span class="stat-chip"><strong>${formatDuration(stats.studyMinutes)}</strong> de estudio</span>
    <span class="stat-chip"><strong>${stats.examCount}</strong> ${examWord}</span>`;
}

/* ---------- Sidebar ---------- */

function renderAutoControls() {
  autoEnabled.checked = state.autoStudy.enabled;
  autoSubject.value = state.autoStudy.subject;
  autoStart.value = state.autoStudy.start;
  autoEnd.value = state.autoStudy.end;
  autoDays.innerHTML = DAYS.map(
    (day) => `
      <label class="day-check" title="${day.name}">
        <input
          type="checkbox"
          value="${day.id}"
          aria-label="${day.name}"
          ${state.autoStudy.days.includes(day.id) ? 'checked' : ''}
        />
        <span aria-hidden="true">${day.initial}</span>
      </label>`,
  ).join('');
  syncAutoDisabled();
}

function syncAutoDisabled() {
  const off = !state.autoStudy.enabled;
  autoBody.classList.toggle('is-off', off);
  autoBody.querySelectorAll('input, select, textarea').forEach((input) => {
    input.disabled = off;
  });
}

function renderAutoNote() {
  const auto = state.autoStudy;
  let className = 'auto-note';
  let text = '';

  if (!auto.enabled) {
    text = 'Activa la reserva para llenar automáticamente tus huecos libres con estudio.';
  } else if (!Array.isArray(auto.days) || auto.days.length === 0) {
    className += ' is-warning';
    text = 'Selecciona al menos un día para reservar.';
  } else if (!isTime(auto.start) || !isTime(auto.end) || toMinutes(auto.end) <= toMinutes(auto.start)) {
    className += ' is-warning';
    text = 'La hora «Hasta» debe ser posterior a «Desde».';
  } else {
    const autoBlocks = generateAutoBlocks(state);
    const totalMinutes = autoBlocks.reduce((sum, block) => sum + durationMinutes(block), 0);
    if (autoBlocks.length === 0) {
      className += ' is-warning';
      text = `No hay huecos libres de al menos ${MIN_AUTO_MINUTES} min en esa franja.`;
    } else {
      className += ' is-active';
      const subject = auto.subject.trim();
      const gapsLabel = autoBlocks.length === 1 ? 'hueco reservado' : 'huecos reservados';
      text = `${autoBlocks.length} ${gapsLabel} · ${formatDuration(totalMinutes)} de estudio${
        subject ? ` de ${subject}` : ''
      }.`;
    }
  }

  autoNote.className = className;
  autoNote.textContent = text;
}

function renderExams() {
  const exams = getExams(state);
  examCount.textContent = String(exams.length);

  if (exams.length === 0) {
    examList.innerHTML = `
      <li class="exam-empty">
        <svg class="icon" aria-hidden="true"><use href="#i-calendar"></use></svg>
        <p>
          <strong>Sin exámenes todavía</strong>
          <span>Añade un examen con fecha para ver aquí la cuenta atrás.</span>
        </p>
      </li>`;
    return;
  }

  const today = new Date();
  examList.innerHTML = exams
    .map((exam) => {
      const day = dayById(exam.day);
      const hasDate = isValidDateISO(exam.date);
      let badge = '';

      if (hasDate) {
        const [, , dayNumber] = exam.date.split('-').map(Number);
        const month = formatShortDate(exam.date).split(' ')[1] || '';
        badge = `
          <span class="exam-date-badge" aria-hidden="true">
            <strong>${dayNumber}</strong>
            <span>${escapeHtml(month)}</span>
          </span>`;
      } else {
        badge = `
          <span class="exam-date-badge" aria-hidden="true">
            <strong>${day.short}</strong>
            <span>${exam.start}</span>
          </span>`;
      }

      const metaParts = [];
      if (exam.subject) metaParts.push(exam.subject);
      metaParts.push(`${day.name} ${formatTimeRange(exam.start, exam.end)}`);
      if (exam.location) metaParts.push(exam.location);

      const countdown = hasDate
        ? `${formatShortDate(exam.date)} · ${countdownLabel(exam.date, today)}`
        : 'Sin fecha';

      return `
        <li>
          <button
            type="button"
            class="exam-item"
            data-exam-id="${escapeHtml(exam.id)}"
            aria-label="Editar examen: ${escapeHtml(exam.title)}"
          >
            ${badge}
            <span class="exam-info">
              <span class="exam-title">${escapeHtml(exam.title)}</span>
              <span class="exam-meta">${escapeHtml(metaParts.join(' · '))}</span>
              <span class="exam-countdown">${escapeHtml(countdown)}</span>
            </span>
          </button>
        </li>`;
    })
    .join('');
}

function renderLive() {
  renderCalendar();
  renderStats();
  renderExams();
  renderAutoNote();
}

/* ---------- Dialog ---------- */

function updateTypeUI(type) {
  const safeType = Object.prototype.hasOwnProperty.call(BLOCK_TYPES, type) ? type : 'clase';
  examDateField.hidden = safeType !== 'examen';
  fTitle.placeholder = TYPE_PLACEHOLDERS[safeType];
  typeHint.textContent = TYPE_HINTS[safeType];
}

function clearFormError() {
  formError.hidden = true;
  formError.textContent = '';
  blockForm.querySelectorAll('[aria-invalid="true"]').forEach((element) => {
    element.removeAttribute('aria-invalid');
  });
}

function showFormError(message, field) {
  formError.textContent = message;
  formError.hidden = false;
  const fieldMap = {
    title: fTitle,
    day: fDay,
    start: fStart,
    end: fEnd,
    date: fDate,
  };
  const target = fieldMap[field];
  if (target) {
    target.setAttribute('aria-invalid', 'true');
    target.focus();
  }
}

function setFormValues(source) {
  fTitle.value = source.title || '';
  fSubject.value = source.subject || '';
  const dayValue = Number(source.day);
  fDay.value = String(dayValue >= 1 && dayValue <= 7 ? dayValue : 1);
  fStart.value = isTime(source.start) ? source.start : '16:00';
  fEnd.value = isTime(source.end) ? source.end : '17:00';
  fDate.value = isValidDateISO(source.date) ? source.date : '';
  fLocation.value = source.location || '';
  fNotes.value = source.notes || '';
}

function openBlockDialog({ mode = 'create', block = null, prefill = null } = {}) {
  clearFormError();
  blockForm.reset();
  editingId = mode === 'edit' && block ? block.id : null;

  const isAutoPrefill = Boolean(mode === 'create' && prefill?.auto);
  const source =
    mode === 'edit' && block
      ? block
      : {
          type: 'clase',
          title: '',
          subject: '',
          day: getTodayWeekday() ?? 1,
          start: '16:00',
          end: '17:00',
          location: '',
          notes: '',
          date: '',
          ...(prefill || {}),
        };

  const type = Object.prototype.hasOwnProperty.call(BLOCK_TYPES, source.type)
    ? source.type
    : 'clase';

  setFormValues(source);
  const radio = typeOptions.querySelector(`input[name="type"][value="${type}"]`);
  if (radio) radio.checked = true;
  updateTypeUI(type);

  if (mode === 'edit') {
    dialogEyebrow.textContent = `${dayById(source.day).name} · ${formatTimeRange(source.start, source.end)}`;
    dialogTitle.textContent = 'Editar bloque';
    deleteBlockBtn.hidden = false;
    saveBtn.textContent = 'Guardar cambios';
  } else if (isAutoPrefill) {
    dialogEyebrow.textContent = 'Sugerencia automática';
    dialogTitle.textContent = 'Fijar bloque de estudio';
    deleteBlockBtn.hidden = true;
    saveBtn.textContent = 'Fijar bloque';
  } else {
    dialogEyebrow.textContent = 'Nuevo bloque';
    dialogTitle.textContent = 'Añadir al plan';
    deleteBlockBtn.hidden = true;
    saveBtn.textContent = 'Guardar bloque';
  }

  if (!blockDialog.open) blockDialog.showModal();
  window.requestAnimationFrame(() => {
    fTitle.focus();
    if (mode === 'edit') fTitle.select();
  });
}

function closeBlockDialog() {
  if (blockDialog.open) blockDialog.close();
}

/* ---------- Event listeners ---------- */

calendar.addEventListener('click', (event) => {
  const blockEl = event.target.closest('.block');
  if (blockEl) {
    event.stopPropagation();
    const blockId = blockEl.dataset.blockId;

    if (blockEl.dataset.auto === 'true') {
      const autoBlock = generateAutoBlocks(state).find((block) => block.id === blockId);
      if (autoBlock) openBlockDialog({ mode: 'create', prefill: autoBlock });
      return;
    }

    const block = state.blocks.find((item) => item.id === blockId);
    if (block) openBlockDialog({ mode: 'edit', block });
    return;
  }

  const dayCol = event.target.closest('.day-col');
  if (!dayCol) return;

  const day = Number(dayCol.dataset.day);
  const displayed = getDisplayBlocks(state);
  const range = getCalendarRange(displayed);
  const totalMinutes = (range.endHour - range.startHour) * 60;
  const rect = dayCol.getBoundingClientRect();
  const relY = event.clientY - rect.top;
  const rawMinutes = (relY / rect.height) * totalMinutes;
  const snapped = Math.max(0, Math.min(totalMinutes - 30, Math.floor(rawMinutes / 30) * 30));
  let startMinutes = range.startHour * 60 + snapped;
  let endMinutes = Math.min(23 * 60 + 59, startMinutes + 60);
  if (endMinutes - startMinutes < 30) startMinutes = endMinutes - 60;

  openBlockDialog({
    mode: 'create',
    prefill: {
      day,
      start: fromMinutes(startMinutes),
      end: fromMinutes(endMinutes),
    },
  });
});

autoEnabled.addEventListener('change', () => {
  state.autoStudy.enabled = autoEnabled.checked;
  persist();
  syncAutoDisabled();
  renderLive();
});

autoSubject.addEventListener('input', () => {
  state.autoStudy.subject = autoSubject.value.slice(0, 40);
  persist();
  renderLive();
});

autoStart.addEventListener('change', () => {
  if (!autoStart.value) {
    autoStart.value = state.autoStudy.start;
    return;
  }
  state.autoStudy.start = autoStart.value;
  persist();
  renderLive();
});

autoEnd.addEventListener('change', () => {
  if (!autoEnd.value) {
    autoEnd.value = state.autoStudy.end;
    return;
  }
  state.autoStudy.end = autoEnd.value;
  persist();
  renderLive();
});

autoDays.addEventListener('change', (event) => {
  const input = event.target.closest('input[type="checkbox"]');
  if (!input) return;
  const day = Number(input.value);
  const days = new Set(state.autoStudy.days);
  if (input.checked) days.add(day);
  else days.delete(day);
  state.autoStudy.days = [...days].sort((a, b) => a - b);
  persist();
  renderLive();
});

examList.addEventListener('click', (event) => {
  const button = event.target.closest('.exam-item');
  if (!button) return;
  const exam = state.blocks.find((block) => block.id === button.dataset.examId);
  if (exam) openBlockDialog({ mode: 'edit', block: exam });
});

addBtn.addEventListener('click', () => {
  openBlockDialog({
    mode: 'create',
    prefill: { day: getTodayWeekday() ?? 1, start: '16:00', end: '17:00' },
  });
});

addExamBtn.addEventListener('click', () => {
  openBlockDialog({
    mode: 'create',
    prefill: {
      type: 'examen',
      day: getTodayWeekday() ?? 1,
      start: '09:00',
      end: '10:30',
    },
  });
});

printBtn.addEventListener('click', () => window.print());

resetBtn.addEventListener('click', () => {
  const confirmed = window.confirm(
    '¿Quieres restablecer el plan de ejemplo? Se borrarán tus bloques y ajustes guardados.',
  );
  if (!confirmed) return;
  state = normalizeState(clone(DEFAULT_STATE));
  persist();
  renderAutoControls();
  renderLive();
  showToast('Plan de ejemplo restablecido');
});

typeOptions.addEventListener('change', (event) => {
  const input = event.target.closest('input[name="type"]');
  if (!input) return;
  updateTypeUI(input.value);
});

blockForm.addEventListener('input', () => {
  if (!formError.hidden) clearFormError();
});

blockForm.addEventListener('submit', (event) => {
  event.preventDefault();
  clearFormError();

  const checkedType = typeOptions.querySelector('input[name="type"]:checked');
  const type = checkedType ? checkedType.value : 'clase';

  const result = validateBlock({
    title: fTitle.value,
    type,
    subject: fSubject.value,
    day: Number(fDay.value),
    start: fStart.value,
    end: fEnd.value,
    location: fLocation.value,
    notes: fNotes.value,
    date: type === 'examen' ? fDate.value : '',
  });

  if (!result.ok) {
    showFormError(result.error, result.field);
    return;
  }

  if (editingId) {
    const index = state.blocks.findIndex((block) => block.id === editingId);
    if (index !== -1) {
      state.blocks[index] = { id: editingId, ...result.block };
    }
    persist();
    closeBlockDialog();
    renderLive();
    showToast('Bloque actualizado');
    return;
  }

  state.blocks.push({ id: createId(), ...result.block });
  persist();
  closeBlockDialog();
  renderLive();
  showToast(result.block.type === 'examen' ? 'Examen añadido' : 'Bloque añadido');
});

deleteBlockBtn.addEventListener('click', () => {
  if (!editingId) return;
  state.blocks = state.blocks.filter((block) => block.id !== editingId);
  persist();
  closeBlockDialog();
  renderLive();
  showToast('Bloque eliminado');
});

closeDialogBtn.addEventListener('click', closeBlockDialog);
cancelBtn.addEventListener('click', closeBlockDialog);

blockDialog.addEventListener('close', () => {
  editingId = null;
  clearFormError();
});

blockDialog.addEventListener('click', (event) => {
  if (event.target === blockDialog) closeBlockDialog();
});

window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  state = loadState();
  renderAutoControls();
  renderLive();
});

/* ---------- Init ---------- */

renderAutoControls();
renderLive();
