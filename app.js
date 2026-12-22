import {
  BLOCK_TYPES,
  DAYS,
  DEFAULT_STATE,
  EMPTY_STATE,
  MIN_AUTO_MINUTES,
  addDaysDate,
  addMonthsDate,
  buildStudyPlans,
  clone,
  countdownLabel,
  decodeSharePayload,
  dayById,
  durationMinutes,
  encodeSharePayload,
  formatDuration,
  formatTimeRange,
  fromMinutes,
  generateAutoBlocks,
  generateAutoBlocksForDate,
  getBlocksForDate,
  getCalendarRange,
  getExams,
  getMonthGridDates,
  getRecurringBlocks,
  getStatsFromBlocks,
  getWeekDateISOs,
  isTime,
  isValidDateISO,
  layoutBlocks,
  normalizeState,
  parseLocalDate,
  startOfMonthDate,
  startOfWeekDate,
  toLocalDateISO,
  toMinutes,
  validateBlock,
  weekdayFromISO,
} from './logic.js';

const LEGACY_STORAGE_KEY = 'plan-estudio-v1';
const PROFILES_KEY = 'plan-estudio-profiles-v1';
const ACTIVE_PROFILE_KEY = 'plan-estudio-active-profile-v1';
const PROFILE_DATA_PREFIX = 'plan-estudio-data-v1:';
const HOUR_PX = 60; // Keep in sync with --hour-height in styles.css

const TYPE_ICONS = {
  clase: 'i-grad',
  examen: 'i-exam',
  actividad: 'i-flag',
  estudio: 'i-book',
  plan: 'i-book',
};

const TYPE_PLACEHOLDERS = {
  clase: 'Ej. Clase particular',
  examen: 'Ej. Examen de Física',
  actividad: 'Ej. Entrenamiento',
  estudio: 'Ej. Repasar tema 3',
};

const TYPE_HINTS = {
  clase: 'Clases y clases particulares con horario fijo.',
  examen:
    'Exámenes: indica la fecha para calcular cuándo y cuánto estudiar con tus huecos libres. Las horas son opcionales (se estiman automáticamente).',
  actividad:
    'Eventos que no son de estudio (entrenamiento, gimnasio, recados…). Ocupan tiempo y te ayudan a ver tu disponibilidad real.',
  estudio: 'Sesiones de estudio o repaso que quieres reservar.',
};

const MONTH_SHORT_FORMATTER = new Intl.DateTimeFormat('es-ES', { month: 'short' });
const MONTH_LONG_FORMATTER = new Intl.DateTimeFormat('es-ES', { month: 'long' });

const $ = (selector) => document.querySelector(selector);

const calendar = $('#calendar');
const calendarScroll = $('.calendar-scroll');
const weekStats = $('#weekStats');
const viewWeekBtn = $('#viewWeekBtn');
const viewMonthsBtn = $('#viewMonthsBtn');
const prevPeriodBtn = $('#prevPeriodBtn');
const nextPeriodBtn = $('#nextPeriodBtn');
const todayBtn = $('#todayBtn');
const periodLabel = $('#periodLabel');
const plannerHintText = $('#plannerHintText');
const mobileScrollHintText = $('#mobileScrollHintText');

const autoEnabled = $('#autoEnabled');
const autoBody = $('#autoBody');
const autoSubject = $('#autoSubject');
const autoDays = $('#autoDays');
const autoStart = $('#autoStart');
const autoEnd = $('#autoEnd');
const autoNote = $('#autoNote');

const examList = $('#examList');
const examCount = $('#examCount');
const planList = $('#planList');
const planCount = $('#planCount');

const addBtn = $('#addBtn');
const addExamBtn = $('#addExamBtn');
const printBtn = $('#printBtn');
const resetBtn = $('#resetBtn');
const toast = $('#toast');
const installAndroidBtn = $('#installAndroidBtn');
const installIosBtn = $('#installIosBtn');
const installStatus = $('#installStatus');
const iosSteps = $('#iosSteps');
const androidSteps = $('#androidSteps');

const profileMenuBtn = $('#profileMenuBtn');
const profileAvatar = $('#profileAvatar');
const profileName = $('#profileName');
const profileDialog = $('#profileDialog');
const closeProfileDialogBtn = $('#closeProfileDialog');
const profileList = $('#profileList');
const newProfileForm = $('#newProfileForm');
const newProfileName = $('#newProfileName');
const profileError = $('#profileError');
const sharePlanBtn = $('#sharePlanBtn');
const shareDialog = $('#shareDialog');
const shareDialogEyebrow = $('#shareDialogEyebrow');
const shareDialogTitle = $('#shareDialogTitle');
const shareDialogContent = $('#shareDialogContent');
const closeShareDialogBtn = $('#closeShareDialog');

const blockDialog = $('#blockDialog');
const blockForm = $('#blockForm');
const dialogEyebrow = $('#dialogEyebrow');
const dialogTitle = $('#dialogTitle');
const typeOptions = $('#typeOptions');
const typeHint = $('#typeHint');
const fTitle = $('#fTitle');
const fSubject = $('#fSubject');
const fDays = $('#fDays');
const daysField = $('#daysField');
const fStart = $('#fStart');
const fEnd = $('#fEnd');
const fDate = $('#fDate');
const fStudyHours = $('#fStudyHours');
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
let deferredInstallPrompt = null;
let pendingSharedPlan = null;
let shareDialogMode = null;
let sharedHashRequestId = 0;

let viewMode = 'week'; // 'week' | 'twoMonths'
let weekStart = startOfWeekDate(new Date());
let twoMonthStart = startOfMonthDate(new Date());
let mobileSelectedDay = weekdayFromISO(toLocalDateISO(new Date()));

function isMobileLayout() {
  return window.matchMedia('(max-width: 720px)').matches;
}

let profiles = [];
let activeProfileId = null;
let state = normalizeState(clone(DEFAULT_STATE));

function profileDataKey(profileId) {
  return `${PROFILE_DATA_PREFIX}${profileId}`;
}

function generateProfileId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `profile-${crypto.randomUUID()}`;
  }
  return `profile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeProfileName(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 24);
}

function profileInitial(name) {
  const chars = Array.from(normalizeProfileName(name));
  return chars.length > 0 ? chars[0].toLocaleUpperCase('es') : '?';
}

function readProfilesFromStorage() {
  try {
    const raw = window.localStorage.getItem(PROFILES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const seen = new Set();
    const cleaned = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const id = typeof item.id === 'string' ? item.id.trim() : '';
      const name = normalizeProfileName(item.name);
      if (!id || !name || seen.has(id)) continue;
      seen.add(id);
      cleaned.push({
        id,
        name,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
      });
    }
    return cleaned.length > 0 ? cleaned : null;
  } catch {
    return null;
  }
}

function loadProfileState(profileId) {
  try {
    const raw = window.localStorage.getItem(profileDataKey(profileId));
    if (raw) return normalizeState(JSON.parse(raw));
  } catch {
    return normalizeState(clone(DEFAULT_STATE));
  }
  return normalizeState(clone(DEFAULT_STATE));
}

function saveProfileState(profileId, profileState) {
  try {
    window.localStorage.setItem(
      profileDataKey(profileId),
      JSON.stringify(profileState),
    );
    return true;
  } catch {
    return false;
  }
}

function saveProfiles() {
  try {
    window.localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
    return true;
  } catch {
    return false;
  }
}

function saveActiveProfileId() {
  try {
    window.localStorage.setItem(ACTIVE_PROFILE_KEY, activeProfileId);
  } catch {
    // El perfil sigue activo en memoria aunque el navegador no permita guardar.
  }
}

function initializeProfiles() {
  const stored = readProfilesFromStorage();
  if (stored) {
    profiles = stored;
  } else {
    const id = generateProfileId();
    const createdAt = new Date().toISOString();
    profiles = [{ id, name: 'Mi plan', createdAt }];

    let legacyState = null;
    try {
      const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) legacyState = normalizeState(JSON.parse(legacyRaw));
    } catch {
      legacyState = null;
    }

    const initialData = legacyState || normalizeState(clone(DEFAULT_STATE));
    const savedData = saveProfileState(id, initialData);
    const savedProfiles = saveProfiles();
    activeProfileId = id;
    saveActiveProfileId();
    if (legacyState && savedData && savedProfiles) {
      try {
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        // Si no se puede limpiar la clave antigua, se ignora: ya está migrada.
      }
    }
  }

  let storedActive = null;
  try {
    storedActive = window.localStorage.getItem(ACTIVE_PROFILE_KEY);
  } catch {
    storedActive = null;
  }
  if (profiles.some((profile) => profile.id === storedActive)) {
    activeProfileId = storedActive;
  } else if (!profiles.some((profile) => profile.id === activeProfileId)) {
    activeProfileId = profiles[0].id;
  }
  saveActiveProfileId();
  state = loadProfileState(activeProfileId);
}

function getActiveProfile() {
  return profiles.find((profile) => profile.id === activeProfileId) || profiles[0];
}

function resetPlannerViewToToday() {
  const today = new Date();
  viewMode = 'week';
  weekStart = startOfWeekDate(today);
  twoMonthStart = startOfMonthDate(today);
  mobileSelectedDay = weekdayFromISO(toLocalDateISO(today));
  calendarScroll.scrollLeft = 0;
}

function persist() {
  const saved = saveProfileState(activeProfileId, state);
  if (!saved) showToast('No se pudo guardar en este navegador');
  return saved;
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

function getTodayISO() {
  return toLocalDateISO(new Date());
}

function getTodayWeekday() {
  return weekdayFromISO(getTodayISO());
}

function monthShort(date) {
  return MONTH_SHORT_FORMATTER.format(date).replace('.', '');
}

function monthLong(date) {
  const value = MONTH_LONG_FORMATTER.format(date).replace('.', '');
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatShortDate(dateISO) {
  if (!isValidDateISO(dateISO)) return '';
  const date = parseLocalDate(dateISO);
  return `${date.getDate()} ${monthShort(date)}`;
}

function formatSessionDate(dateISO) {
  if (!isValidDateISO(dateISO)) return '';
  const date = parseLocalDate(dateISO);
  const weekday = dayById(weekdayFromISO(dateISO)).short;
  return `${weekday} ${date.getDate()} ${monthShort(date)}`;
}

function formatWeekRange(startDate) {
  const endDate = addDaysDate(startDate, 6);
  const startDay = startDate.getDate();
  const endDay = endDate.getDate();
  const startMonth = monthShort(startDate);
  const endMonth = monthShort(endDate);
  const startYear = startDate.getFullYear();
  const endYear = endDate.getFullYear();

  if (startYear !== endYear) {
    return `${startDay} ${startMonth} ${startYear} – ${endDay} ${endMonth} ${endYear}`;
  }
  if (startMonth !== endMonth) {
    return `${startDay} ${startMonth} – ${endDay} ${endMonth} ${endYear}`;
  }
  return `${startDay} – ${endDay} ${startMonth} ${endYear}`;
}

function formatMonthYear(date) {
  return `${monthLong(date)} ${date.getFullYear()}`;
}

function formatTwoMonthRange(startDate) {
  return `${formatMonthYear(startDate)} – ${formatMonthYear(addMonthsDate(startDate, 1))}`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2200);
}

/* ---------- Week data ---------- */

function buildWeekData(plans, now) {
  const weekDates = getWeekDateISOs(toLocalDateISO(weekStart));
  const blocksByDate = new Map();
  const allBlocks = [];

  for (const dateISO of weekDates) {
    const weekday = weekdayFromISO(dateISO);
    const manualBlocks = getBlocksForDate(state, dateISO).map((block) => ({
      ...block,
      day: weekday,
      occurrenceDate: dateISO,
    }));
    const autoBlocks = generateAutoBlocksForDate(state, dateISO).map((block) => ({
      ...block,
      occurrenceDate: dateISO,
    }));
    const planBlocks = [];
    for (const plan of plans) {
      for (const session of plan.sessions) {
        if (session.date !== dateISO) continue;
        planBlocks.push({
          ...session,
          id: `plan-${session.examId}-${dateISO}-${session.start}`,
          type: 'plan',
          auto: false,
          date: dateISO,
          occurrenceDate: dateISO,
          location: '',
          notes: '',
          studyHours: null,
        });
      }
    }
    const blocks = [...manualBlocks, ...autoBlocks, ...planBlocks];
    blocksByDate.set(dateISO, blocks);
    allBlocks.push(...blocks);
  }

  return {
    weekDates,
    blocksByDate,
    allBlocks,
    range: getCalendarRange(allBlocks),
    todayISO: toLocalDateISO(now),
  };
}

/* ---------- Calendar ---------- */

function renderPeriodControls() {
  const isWeek = viewMode === 'week';
  viewWeekBtn.classList.toggle('is-active', isWeek);
  viewWeekBtn.setAttribute('aria-selected', String(isWeek));
  viewMonthsBtn.classList.toggle('is-active', !isWeek);
  viewMonthsBtn.setAttribute('aria-selected', String(!isWeek));

  if (isWeek) {
    periodLabel.textContent = formatWeekRange(weekStart);
    plannerHintText.textContent = isMobileLayout()
      ? 'Elige un día en la tira superior y toca un bloque para editarlo. Los bloques punteados son sugerencias: verde para la reserva automática y azul para el plan de examen.'
      : 'Haz clic en un hueco para añadir un bloque o en un bloque para editarlo. Los bloques punteados son sugerencias: verde para la reserva automática y azul para el plan de examen.';
    mobileScrollHintText.textContent = 'Desliza el horario para ver todos los días';
    calendarScroll.setAttribute(
      'aria-label',
      'Calendario semanal, desplázate horizontalmente si es necesario',
    );
  } else {
    periodLabel.textContent = formatTwoMonthRange(twoMonthStart);
    plannerHintText.textContent =
      'Vista de dos meses: consulta los exámenes y las sesiones de estudio planificadas. Haz clic en un día o en una sesión para abrir su semana.';
    mobileScrollHintText.textContent = 'Desliza el calendario para ver el mes completo';
    calendarScroll.setAttribute(
      'aria-label',
      'Calendario de dos meses; haz clic en un día para abrir su semana',
    );
  }
}

function renderBlock(block, range) {
  const pxPerMinute = HOUR_PX / 60;
  const start = toMinutes(block.start);
  const rangeStart = range.startHour * 60;
  const top = (start - rangeStart) * pxPerMinute;
  const minutes = Math.max(durationMinutes(block), 1);
  const height = Math.max(minutes * pxPerMinute, 22);

  const isPlan = block.type === 'plan';
  const isAuto = Boolean(block.auto);

  let sizeClass = '';
  if (minutes <= 35) sizeClass = ' block--tiny';
  else if (minutes <= 55) sizeClass = ' block--short';

  const autoClass = isAuto ? ' block--auto' : '';
  const iconId = isPlan
    ? 'i-book'
    : isAuto
      ? 'i-sparkles'
      : TYPE_ICONS[block.type] || 'i-book';

  const metaParts = [];
  if (isPlan) {
    metaParts.push('Plan de examen');
  } else if (isAuto) {
    metaParts.push('Hueco libre');
  } else {
    if (block.subject) metaParts.push(block.subject);
    if (block.location) metaParts.push(block.location);
    if (block.type === 'examen' && isValidDateISO(block.date)) {
      metaParts.push(formatShortDate(block.date));
    }
  }
  const meta = metaParts.join(' · ');

  const dayName = dayById(block.day).name;
  const typeLabel = isPlan
    ? 'Plan de examen'
    : BLOCK_TYPES[block.type]?.label || 'Bloque';
  let ariaLabel;
  if (isPlan) {
    ariaLabel = `Plan de examen: ${block.title}. ${dayName}, de ${block.start} a ${block.end}. Sesión sugerida para preparar el examen.`;
  } else if (isAuto) {
    ariaLabel = `${typeLabel}: ${block.title}. ${dayName}, de ${block.start} a ${block.end}. Sugerencia automática; pulsa para fijarla como bloque.`;
  } else {
    ariaLabel = `${typeLabel}: ${block.title}. ${dayName}, de ${block.start} a ${block.end}. Pulsa para editar.`;
  }

  const occurrenceDate = block.occurrenceDate || block.date || '';
  const tag = isPlan ? 'div' : 'button';
  const tagAttributes = isPlan ? 'role="note"' : 'type="button"';

  return `
    <${tag}
      ${tagAttributes}
      class="block block--${block.type}${autoClass}${sizeClass}"
      data-block-id="${escapeHtml(block.id || '')}"
      data-auto="${isAuto ? 'true' : 'false'}"
      data-plan="${isPlan ? 'true' : 'false'}"
      data-date="${occurrenceDate}"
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
    </${tag}>`;
}

function renderWeekCalendar(ctx) {
  const { weekData } = ctx;
  const { weekDates, blocksByDate, range, todayISO } = weekData;
  const totalHours = range.endHour - range.startHour;
  calendar.style.setProperty('--total-hours', String(totalHours));

  let html = '<div class="calendar-head"><div class="gutter-head" aria-hidden="true"></div>';

  for (const dateISO of weekDates) {
    const date = parseLocalDate(dateISO);
    const weekday = weekdayFromISO(dateISO);
    const day = dayById(weekday);
    const count = blocksByDate.get(dateISO).length;
    const isToday = dateISO === todayISO;
    const isWeekend = weekday >= 6;
    const dateLabel = `${date.getDate()} ${monthShort(date)}`;
    const countLabel =
      count === 0 ? 'Sin bloques' : `${count} ${count === 1 ? 'bloque' : 'bloques'}`;
    html += `
      <div class="day-head${isToday ? ' is-today' : ''}${isWeekend ? ' is-weekend' : ''}">
        <span class="day-head-name">${day.name}${isToday ? '<span class="today-pill">Hoy</span>' : ''}</span>
        <span class="day-head-meta">${dateLabel} · ${countLabel}</span>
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

  for (const dateISO of weekDates) {
    const date = parseLocalDate(dateISO);
    const weekday = weekdayFromISO(dateISO);
    const day = dayById(weekday);
    const laidOut = layoutBlocks(blocksByDate.get(dateISO));
    const isToday = dateISO === todayISO;
    const isWeekend = weekday >= 6;
    html += `<div class="day-col${isToday ? ' is-today' : ''}${isWeekend ? ' is-weekend' : ''}" data-day="${weekday}" data-date="${dateISO}" role="group" aria-label="${day.name} ${date.getDate()} ${monthShort(date)}">`;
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

function renderMonthsView(ctx) {
  const { plans, now } = ctx;
  const todayISO = toLocalDateISO(now);
  const sessionsByDate = new Map();

  for (const plan of plans) {
    for (const session of plan.sessions) {
      if (!sessionsByDate.has(session.date)) sessionsByDate.set(session.date, []);
      sessionsByDate.get(session.date).push(session);
    }
  }

  const months = [twoMonthStart, addMonthsDate(twoMonthStart, 1)];
  let html = '<div class="months-view">';

  for (const monthDate of months) {
    const monthIndex = monthDate.getMonth();
    const year = monthDate.getFullYear();
    const title = formatMonthYear(monthDate);
    const dates = getMonthGridDates(year, monthIndex);

    html += `
      <section class="month" aria-label="${escapeHtml(title)}">
        <h3 class="month-title">${escapeHtml(title)}</h3>
        <div class="month-weekdays" aria-hidden="true">
          <span>Lun</span><span>Mar</span><span>Mié</span><span>Jue</span><span>Vie</span><span>Sáb</span><span>Dom</span>
        </div>
        <div class="month-grid">`;

    for (const dateISO of dates) {
      const date = parseLocalDate(dateISO);
      const inMonth = date.getMonth() === monthIndex;
      const weekday = weekdayFromISO(dateISO);
      const isToday = dateISO === todayISO;
      const isWeekend = weekday >= 6;

      const examsInDay = inMonth
        ? getBlocksForDate(state, dateISO).filter(
            (block) => block.type === 'examen' && block.date === dateISO,
          )
        : [];
      const sessionsInDay = inMonth ? sessionsByDate.get(dateISO) || [] : [];
      const events = [
        ...examsInDay.map((block) => ({ kind: 'exam', block })),
        ...sessionsInDay.map((session) => ({ kind: 'plan', session })),
      ];
      const visibleEvents = events.slice(0, 3);
      const hiddenCount = events.length - visibleEvents.length;

      const routineTypes = inMonth
        ? [
            ...new Set(
              getRecurringBlocks(state)
                .filter((block) => Number(block.day) === weekday)
                .map((block) => block.type),
            ),
          ]
        : [];

      html += `<div class="month-cell${inMonth ? '' : ' is-outside'}${isToday ? ' is-today' : ''}${isWeekend ? ' is-weekend' : ''}" data-date="${dateISO}">`;
      const dayAriaLabel = inMonth
        ? `Abrir la semana del ${date.getDate()} de ${monthLong(date)}`
        : `${date.getDate()} de ${monthLong(date)}`;
      html += `<button type="button" class="month-day" data-date="${dateISO}" aria-label="${escapeHtml(dayAriaLabel)}"${inMonth ? '' : ' tabindex="-1"'}>${date.getDate()}</button>`;
      html += '<div class="month-events">';

      for (const event of visibleEvents) {
        if (event.kind === 'exam') {
          const block = event.block;
          const label = `Examen ${block.subject || block.title}`;
          html += `<button type="button" class="month-event month-event--exam" data-exam-id="${escapeHtml(block.id)}" title="${escapeHtml(`Examen: ${block.title} · ${formatTimeRange(block.start, block.end)}`)}" aria-label="${escapeHtml(`Examen: ${block.title}, ${formatTimeRange(block.start, block.end)}`)}"><span class="month-event-title">${escapeHtml(label)}</span><span class="month-event-time">${escapeHtml(block.start)}</span></button>`;
        } else {
          const session = event.session;
          html += `<button type="button" class="month-event month-event--plan" data-plan-date="${session.date}" title="${escapeHtml(`${session.title} · ${formatTimeRange(session.start, session.end)}`)}" aria-label="${escapeHtml(`${session.title}, ${formatTimeRange(session.start, session.end)}`)}"><span class="month-event-title">${escapeHtml(session.title)}</span><span class="month-event-time">${escapeHtml(session.start)}</span></button>`;
        }
      }
      if (hiddenCount > 0) {
        html += `<span class="month-more">+${hiddenCount} más</span>`;
      }
      html += '</div>';

      if (routineTypes.length > 0) {
        const routineLabel = routineTypes
          .map((type) => BLOCK_TYPES[type]?.label || type)
          .join(', ');
        html += `<span class="month-routine" title="Rutina semanal: ${escapeHtml(routineLabel)}" aria-label="Rutina semanal: ${escapeHtml(routineLabel)}">${routineTypes
          .map((type) => `<span class="legend-dot type-${type}"></span>`)
          .join('')}</span>`;
      }

      html += '</div>';
    }

    html += '</div></section>';
  }

  html += '</div>';
  calendar.innerHTML = html;
}

function renderMobileBlock(block) {
  const isPlan = block.type === 'plan';
  const isAuto = Boolean(block.auto);
  const iconId = isPlan
    ? 'i-book'
    : isAuto
      ? 'i-sparkles'
      : TYPE_ICONS[block.type] || 'i-book';

  const metaParts = [];
  if (isPlan) {
    metaParts.push('Sesión sugerida para preparar el examen');
  } else if (isAuto) {
    metaParts.push('Hueco libre reservado automáticamente');
  } else {
    if (block.subject) metaParts.push(block.subject);
    if (block.location) metaParts.push(block.location);
    if (block.type === 'examen' && isValidDateISO(block.date)) {
      metaParts.push(formatShortDate(block.date));
    }
  }
  const meta = metaParts.join(' · ');

  const tags = [];
  if (isPlan) tags.push('Plan examen');
  else if (isAuto) tags.push('Auto');

  const occurrenceDate = block.occurrenceDate || block.date || '';
  const tag = isPlan ? 'div' : 'button';
  const tagAttributes = isPlan ? 'role="note"' : 'type="button"';

  return `
    <${tag}
      ${tagAttributes}
      class="mobile-block mobile-block--${block.type}${isAuto ? ' mobile-block--auto' : ''}${isPlan ? ' mobile-block--plan' : ''}"
      data-block-id="${escapeHtml(block.id || '')}"
      data-auto="${isAuto ? 'true' : 'false'}"
      data-plan="${isPlan ? 'true' : 'false'}"
      data-date="${occurrenceDate}"
    >
      <span class="mobile-block-time">
        <strong>${block.start}</strong>
        <span>${block.end}</span>
      </span>
      <span class="mobile-block-body">
        <span class="mobile-block-head">
          <svg class="icon" aria-hidden="true"><use href="#${iconId}"></use></svg>
          <span class="mobile-block-title">${escapeHtml(block.title)}</span>
        </span>
        ${meta ? `<span class="mobile-block-meta">${escapeHtml(meta)}</span>` : ''}
        ${tags.length > 0 ? `<span class="mobile-block-tags">${tags.map((tagLabel) => `<span class="mobile-block-tag">${escapeHtml(tagLabel)}</span>`).join('')}</span>` : ''}
      </span>
    </${tag}>`;
}

function renderMobileWeekCalendar(ctx) {
  const { weekData } = ctx;
  const { weekDates, blocksByDate, todayISO } = weekData;
  const selectedDateISO = weekDates[mobileSelectedDay - 1] || weekDates[0];

  let html = '<div class="mobile-week">';
  html += '<div class="mobile-day-strip" role="tablist" aria-label="Días de la semana">';

  for (const dateISO of weekDates) {
    const date = parseLocalDate(dateISO);
    const weekday = weekdayFromISO(dateISO);
    const day = dayById(weekday);
    const count = blocksByDate.get(dateISO).length;
    const isSelected = dateISO === selectedDateISO;
    const isToday = dateISO === todayISO;
    const isWeekend = weekday >= 6;
    const countLabel = `${count} ${count === 1 ? 'bloque' : 'bloques'}`;
    html += `
      <button
        type="button"
        role="tab"
        aria-selected="${isSelected}"
        class="mobile-day-tab${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}${isWeekend ? ' is-weekend' : ''}"
        data-mobile-date="${dateISO}"
        aria-label="${day.name} ${date.getDate()} ${monthLong(date)}, ${countLabel}"
      >
        <span class="mobile-day-tab-name">${day.short}</span>
        <span class="mobile-day-tab-date">${date.getDate()}</span>
        <span class="mobile-day-tab-count">${count > 0 ? count : '·'}</span>
      </button>`;
  }

  html += '</div>';

  const selectedDate = parseLocalDate(selectedDateISO);
  const selectedWeekday = weekdayFromISO(selectedDateISO);
  const selectedDay = dayById(selectedWeekday);
  const selectedBlocks = [...(blocksByDate.get(selectedDateISO) || [])].sort(
    (a, b) =>
      toMinutes(a.start) - toMinutes(b.start) ||
      toMinutes(a.end) - toMinutes(b.end),
  );
  const totalMinutes = selectedBlocks.reduce(
    (sum, block) => sum + durationMinutes(block),
    0,
  );
  const summary =
    selectedBlocks.length === 0
      ? 'Sin bloques'
      : `${selectedBlocks.length} ${selectedBlocks.length === 1 ? 'bloque' : 'bloques'} · ${formatDuration(totalMinutes)}`;

  html += `
    <section class="mobile-day-panel" aria-label="${selectedDay.name} ${selectedDate.getDate()} ${monthLong(selectedDate)}">
      <div class="mobile-day-head">
        <h3 class="mobile-day-title">${selectedDay.name} ${selectedDate.getDate()}</h3>
        <span class="mobile-day-summary">${summary}</span>
      </div>
      <div class="mobile-agenda">`;

  if (selectedBlocks.length === 0) {
    html += `
      <div class="mobile-empty">
        <strong>Hueco libre</strong>
        <span>No tienes nada planificado este día.</span>
      </div>`;
  } else {
    for (const block of selectedBlocks) {
      html += renderMobileBlock(block);
    }
  }

  html += '</div>';
  html += `
      <button type="button" class="btn btn-soft btn-full mobile-add-btn" data-mobile-add="${selectedDateISO}">
        <svg class="icon" aria-hidden="true"><use href="#i-plus"></use></svg>
        Añadir bloque a este día
      </button>
    </section>
  </div>`;

  calendar.innerHTML = html;
}

function renderCalendar(ctx) {
  const isMobile = isMobileLayout();
  calendar.classList.toggle('calendar--months', viewMode === 'twoMonths');
  calendar.classList.toggle('calendar--mobile', isMobile && viewMode === 'week');
  if (viewMode === 'twoMonths') {
    renderMonthsView(ctx);
    return;
  }
  if (isMobile) {
    calendar.style.removeProperty('--total-hours');
    renderMobileWeekCalendar(ctx);
    return;
  }
  calendar.style.removeProperty('--total-hours');
  renderWeekCalendar(ctx);
}

function renderStats(ctx) {
  if (viewMode === 'twoMonths') {
    const startISO = toLocalDateISO(twoMonthStart);
    const endISO = toLocalDateISO(addMonthsDate(twoMonthStart, 2));
    const examsInRange = state.blocks.filter(
      (block) =>
        block.type === 'examen' &&
        isValidDateISO(block.date) &&
        block.date >= startISO &&
        block.date < endISO,
    );
    const sessionsInRange = ctx.plans
      .flatMap((plan) => plan.sessions)
      .filter((session) => session.date >= startISO && session.date < endISO);
    const studyMinutes = sessionsInRange.reduce(
      (sum, session) => sum + session.minutes,
      0,
    );
    const examWord = examsInRange.length === 1 ? 'examen' : 'exámenes';
    const sessionWord = sessionsInRange.length === 1 ? 'sesión' : 'sesiones';
    weekStats.innerHTML = `
      <span class="stat-chip"><strong>${examsInRange.length}</strong> ${examWord}</span>
      <span class="stat-chip"><strong>${sessionsInRange.length}</strong> ${sessionWord} de repaso</span>
      <span class="stat-chip"><strong>${formatDuration(studyMinutes)}</strong> planificadas</span>`;
    return;
  }

  const stats = getStatsFromBlocks(ctx.weekData.allBlocks);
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
  } else if (
    !isTime(auto.start) ||
    !isTime(auto.end) ||
    toMinutes(auto.end) <= toMinutes(auto.start)
  ) {
    className += ' is-warning';
    text = 'La hora «Hasta» debe ser posterior a «Desde».';
  } else {
    const autoBlocks = generateAutoBlocks(state);
    const totalMinutes = autoBlocks.reduce(
      (sum, block) => sum + durationMinutes(block),
      0,
    );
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

function planSummary(plan) {
  if (plan.status === 'no-date') {
    return {
      text: 'Añade una fecha al examen para calcular cuándo estudiar.',
      className: 'plan-summary is-warning',
    };
  }
  if (plan.status === 'today') {
    return {
      text: 'El examen es hoy: no quedan días previos para planificar estudio.',
      className: 'plan-summary is-warning',
    };
  }

  const autoLabel = plan.automaticTarget ? ' (auto)' : '';
  if (plan.status === 'full') {
    return {
      text: `${formatDuration(plan.targetMinutes)} objetivo${autoLabel} · ${plan.sessions.length} ${
        plan.sessions.length === 1 ? 'sesión' : 'sesiones'
      } · ${formatDuration(plan.availableMinutes)} libres antes del examen (franja 09:00–21:00).`,
      className: 'plan-summary is-ok',
    };
  }
  if (plan.status === 'partial') {
    return {
      text: `Solo caben ${formatDuration(plan.scheduledMinutes)} de ${formatDuration(
        plan.targetMinutes,
      )} objetivo${autoLabel} · faltan ${formatDuration(plan.missingMinutes)} por falta de huecos.`,
      className: 'plan-summary is-warning',
    };
  }
  return {
    text: `Sin huecos libres suficientes antes del examen (objetivo ${formatDuration(
      plan.targetMinutes,
    )}${autoLabel}).`,
    className: 'plan-summary is-warning',
  };
}

function renderPlanCard(ctx) {
  const relevantPlans = ctx.plans.filter((plan) => plan.status !== 'past');
  const sessionCount = relevantPlans.reduce(
    (sum, plan) => sum + plan.sessions.length,
    0,
  );
  planCount.textContent = String(sessionCount);

  if (relevantPlans.length === 0) {
    planList.innerHTML = `
      <div class="plan-empty">
        <svg class="icon" aria-hidden="true"><use href="#i-sparkles"></use></svg>
        <p>
          <strong>Sin sesiones planificadas</strong>
          <span>Añade un examen con fecha y calcularemos cuándo estudiar según tus huecos libres.</span>
        </p>
      </div>`;
    return;
  }

  planList.innerHTML = relevantPlans
    .map((plan) => {
      const summary = planSummary(plan);
      const hasDate = isValidDateISO(plan.examDate);
      const sub = hasDate
        ? `${formatSessionDate(plan.examDate)} · ${formatTimeRange(plan.examStart, plan.examEnd)}`
        : 'Sin fecha';
      const sessionsHtml =
        plan.sessions.length > 0
          ? `<ul class="plan-sessions" aria-label="Sesiones de estudio para ${escapeHtml(plan.examTitle)}">${plan.sessions
              .map(
                (session) => `
                  <li>
                    <button
                      type="button"
                      class="plan-session-btn"
                      data-plan-date="${session.date}"
                      title="Abrir la semana del ${escapeHtml(formatSessionDate(session.date))}"
                    >
                      <span>${escapeHtml(formatSessionDate(session.date))}</span>
                      <span class="plan-session-time">${escapeHtml(formatTimeRange(session.start, session.end))}</span>
                    </button>
                  </li>`,
              )
              .join('')}</ul>`
          : '';

      return `
        <article class="plan-item">
          <div class="plan-item-head">
            <div>
              <p class="plan-item-title">${escapeHtml(plan.examTitle)}</p>
              <p class="plan-item-sub">${escapeHtml(sub)}</p>
            </div>
            <button type="button" class="plan-edit-btn" data-plan-exam-id="${escapeHtml(plan.examId)}">Editar</button>
          </div>
          <p class="${summary.className}">${escapeHtml(summary.text)}</p>
          ${sessionsHtml}
        </article>`;
    })
    .join('');
}

function renderLive() {
  const now = new Date();
  const plans = buildStudyPlans(state, now);
  const ctx = {
    now,
    plans,
    weekData: viewMode === 'week' ? buildWeekData(plans, now) : null,
  };
  renderPeriodControls();
  renderCalendar(ctx);
  renderStats(ctx);
  renderExams();
  renderPlanCard(ctx);
  renderAutoNote();
}

/* ---------- View navigation ---------- */

function setViewMode(mode) {
  if (mode !== 'week' && mode !== 'twoMonths') return;
  if (mode === viewMode) return;
  if (mode === 'twoMonths') {
    twoMonthStart = startOfMonthDate(weekStart);
  }
  viewMode = mode;
  calendarScroll.scrollLeft = 0;
  renderLive();
}

function goToWeekOfDate(dateISO) {
  const date = parseLocalDate(dateISO);
  if (!date) return;
  viewMode = 'week';
  weekStart = startOfWeekDate(date);
  mobileSelectedDay = weekdayFromISO(dateISO);
  calendarScroll.scrollLeft = 0;
  renderLive();
}

/* ---------- Dialog ---------- */

function getSelectedFormDays() {
  return [...fDays.querySelectorAll('input[type="checkbox"]:checked')]
    .map((input) => Number(input.value))
    .filter((day) => Number.isInteger(day) && day >= 1 && day <= 7)
    .sort((a, b) => a - b);
}

function setSelectedFormDays(days) {
  const selected = new Set((Array.isArray(days) ? days : [days]).map(Number));
  fDays.querySelectorAll('input[type="checkbox"]').forEach((input) => {
    input.checked = selected.has(Number(input.value));
  });
}

function updateTypeUI(type) {
  const safeType = Object.prototype.hasOwnProperty.call(BLOCK_TYPES, type) ? type : 'clase';
  const isExam = safeType === 'examen';
  examDateField.hidden = !isExam;
  daysField.hidden = isExam;
  fTitle.placeholder = TYPE_PLACEHOLDERS[safeType];
  typeHint.textContent = TYPE_HINTS[safeType];
}

function clearFormError() {
  formError.hidden = true;
  formError.textContent = '';
  blockForm.querySelectorAll('[aria-invalid="true"]').forEach((element) => {
    element.removeAttribute('aria-invalid');
  });
  fDays.classList.remove('is-invalid');
}

function showFormError(message, field) {
  formError.textContent = message;
  formError.hidden = false;
  if (field === 'days' || field === 'day') {
    fDays.classList.add('is-invalid');
    const firstDayInput = fDays.querySelector('input[type="checkbox"]');
    if (firstDayInput) firstDayInput.focus();
    return;
  }
  const fieldMap = {
    title: fTitle,
    start: fStart,
    end: fEnd,
    date: fDate,
    studyHours: fStudyHours,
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
  setSelectedFormDays([
    Number.isInteger(dayValue) && dayValue >= 1 && dayValue <= 7 ? dayValue : 1,
  ]);
  fStart.value = isTime(source.start) ? source.start : '16:00';
  fEnd.value = isTime(source.end) ? source.end : '17:00';
  fDate.value = isValidDateISO(source.date) ? source.date : '';
  fStudyHours.value =
    Number.isFinite(Number(source.studyHours)) && Number(source.studyHours) > 0
      ? String(source.studyHours)
      : '';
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
          day: getTodayWeekday(),
          start: '16:00',
          end: '17:00',
          location: '',
          notes: '',
          date: '',
          studyHours: null,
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

/* ---------- Profile UI ---------- */

function clearProfileError() {
  profileError.hidden = true;
  profileError.textContent = '';
}

function showProfileError(message) {
  profileError.textContent = message;
  profileError.hidden = false;
}

function renderProfileBar() {
  const profile = getActiveProfile();
  if (!profile) return;
  profileAvatar.textContent = profileInitial(profile.name);
  profileName.textContent = profile.name;
  profileMenuBtn.setAttribute(
    'aria-label',
    `Perfil activo: ${profile.name}. Cambiar o gestionar perfiles`,
  );
}

function renderProfileList() {
  profileList.innerHTML = profiles
    .map((profile) => {
      const isActive = profile.id === activeProfileId;
      const deleteDisabled = profiles.length <= 1;
      const name = escapeHtml(profile.name);
      const initial = escapeHtml(profileInitial(profile.name));
      return `
        <li class="profile-row${isActive ? ' is-active' : ''}">
          <button
            type="button"
            class="profile-select-btn"
            data-profile-select="${escapeHtml(profile.id)}"
            ${isActive ? 'aria-current="true"' : ''}
          >
            <span class="profile-avatar" aria-hidden="true">${initial}</span>
            <span class="profile-row-info">
              <strong>${name}</strong>
              <span>${isActive ? 'Perfil activo' : 'Cambiar a este perfil'}</span>
            </span>
            ${isActive ? '<span class="profile-active-badge">Activo</span>' : ''}
          </button>
          <button
            type="button"
            class="icon-btn profile-delete-btn"
            data-profile-delete="${escapeHtml(profile.id)}"
            aria-label="Eliminar perfil ${name}"
            title="${deleteDisabled ? 'Debe haber al menos un perfil' : 'Eliminar perfil'}"
            ${deleteDisabled ? 'disabled' : ''}
          >
            <svg class="icon" aria-hidden="true"><use href="#i-trash"></use></svg>
          </button>
        </li>`;
    })
    .join('');
}

function renderProfileUi() {
  renderProfileBar();
  if (profileDialog.open) renderProfileList();
}

function openProfileDialog() {
  clearProfileError();
  newProfileName.value = '';
  renderProfileList();
  if (!profileDialog.open) profileDialog.showModal();
}

function switchProfile(profileId, { notify = true } = {}) {
  const profile = profiles.find((item) => item.id === profileId);
  if (!profile) return;

  if (profile.id === activeProfileId) {
    if (profileDialog.open) profileDialog.close();
    return;
  }

  persist();
  activeProfileId = profile.id;
  saveActiveProfileId();
  state = loadProfileState(activeProfileId);
  resetPlannerViewToToday();
  renderProfileUi();
  renderAutoControls();
  renderLive();
  if (profileDialog.open) profileDialog.close();
  if (notify) showToast(`Perfil: ${profile.name}`);
}

function createProfile(nameValue) {
  const name = normalizeProfileName(nameValue);
  if (!name) {
    showProfileError('Escribe un nombre para el perfil.');
    newProfileName.focus();
    return;
  }
  const lowerName = name.toLocaleLowerCase('es');
  if (profiles.some((profile) => profile.name.toLocaleLowerCase('es') === lowerName)) {
    showProfileError('Ya existe un perfil con ese nombre.');
    newProfileName.focus();
    return;
  }

  persist();
  const id = generateProfileId();
  const profile = { id, name, createdAt: new Date().toISOString() };
  profiles.push(profile);
  saveProfileState(id, normalizeState(clone(EMPTY_STATE)));
  saveProfiles();

  activeProfileId = id;
  saveActiveProfileId();
  state = loadProfileState(id);
  resetPlannerViewToToday();
  newProfileName.value = '';
  clearProfileError();
  renderProfileUi();
  renderAutoControls();
  renderLive();
  if (profileDialog.open) profileDialog.close();
  showToast(`Perfil «${name}» creado`);
}

function deleteProfile(profileId) {
  if (profiles.length <= 1) return;
  const profile = profiles.find((item) => item.id === profileId);
  if (!profile) return;

  const confirmed = window.confirm(
    `¿Eliminar el perfil «${profile.name}»? Se borrarán sus datos guardados en este navegador.`,
  );
  if (!confirmed) return;

  const wasActive = profile.id === activeProfileId;
  profiles = profiles.filter((item) => item.id !== profile.id);
  try {
    window.localStorage.removeItem(profileDataKey(profile.id));
  } catch {
    // Si no se puede limpiar, el perfil ya no aparece en la lista.
  }
  saveProfiles();

  if (wasActive) {
    activeProfileId = profiles[0].id;
    saveActiveProfileId();
    state = loadProfileState(activeProfileId);
    resetPlannerViewToToday();
    renderProfileUi();
    renderAutoControls();
    renderLive();
  } else {
    renderProfileUi();
  }
  showToast('Perfil eliminado');
}

/* ---------- Compartir plan ---------- */

function summarizePlan(planState) {
  const blocks = Array.isArray(planState?.blocks) ? planState.blocks : [];
  const exams = blocks.filter((block) => block.type === 'examen').length;
  return { blocks: blocks.length, exams };
}

function buildShareUrl(payload) {
  const url = new URL(window.location.href);
  url.hash = `plan=${payload}`;
  return url.href;
}

function clearShareHash() {
  if (!window.location.hash.startsWith('#plan=')) return;
  try {
    const url = new URL(window.location.href);
    url.hash = '';
    window.history.replaceState(null, '', url.toString());
  } catch {
    // Si no se puede limpiar el hash, se ignora.
  }
}

async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Se intenta el método clásico como alternativa.
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    return copied;
  } catch {
    return false;
  }
}

function renderShareDialogShare(profile, url) {
  shareDialogMode = 'share';
  shareDialogEyebrow.textContent = 'Compartir plan';
  shareDialogTitle.textContent = 'Comparte tu plan';
  const stats = summarizePlan(state);
  const canNativeShare = typeof navigator.share === 'function';

  shareDialogContent.innerHTML = `
    <div class="share-profile-line">
      <span class="profile-avatar" aria-hidden="true">${escapeHtml(profileInitial(profile.name))}</span>
      <div>
        <strong>${escapeHtml(profile.name)}</strong>
        <span class="share-profile-meta">${stats.blocks} ${stats.blocks === 1 ? 'bloque' : 'bloques'} · ${stats.exams} ${stats.exams === 1 ? 'examen' : 'exámenes'}</span>
      </div>
    </div>
    <label class="field">
      <span class="field-label">Enlace para compartir</span>
      <input
        type="text"
        id="shareLinkInput"
        class="share-link-input"
        readonly
        value="${escapeHtml(url)}"
        aria-label="Enlace para compartir el plan"
      />
    </label>
    <div class="share-actions">
      <button type="button" class="btn btn-primary" data-share-action="copy">
        <svg class="icon" aria-hidden="true"><use href="#i-share"></use></svg>
        Copiar enlace
      </button>
      ${
        canNativeShare
          ? `<button type="button" class="btn btn-ghost" data-share-action="native">
              <svg class="icon" aria-hidden="true"><use href="#i-share"></use></svg>
              Compartir…
            </button>`
          : ''
      }
    </div>
    <p class="share-status" id="shareStatus" role="status" aria-live="polite"></p>
    <p class="share-note">
      El enlace contiene una copia codificada de este plan y el nombre del perfil
      (${escapeHtml(profile.name)}). No incluye tus otros perfiles ni datos de la cuenta.
      Cualquiera que tenga el enlace puede importarlo.
    </p>`;
}

function renderShareDialogImport(shared) {
  shareDialogMode = 'import';
  shareDialogEyebrow.textContent = 'Plan compartido';
  shareDialogTitle.textContent = 'Te han compartido un plan';
  const stats = summarizePlan(shared.state);
  const current = getActiveProfile();

  shareDialogContent.innerHTML = `
    <div class="share-profile-line">
      <span class="profile-avatar" aria-hidden="true">${escapeHtml(profileInitial(shared.profileName))}</span>
      <div>
        <strong>${escapeHtml(shared.profileName)}</strong>
        <span class="share-profile-meta">Plan compartido</span>
      </div>
    </div>
    <div class="share-import-summary">
      <div class="share-stat">
        <strong>${stats.blocks}</strong>
        <span>bloques</span>
      </div>
      <div class="share-stat">
        <strong>${stats.exams}</strong>
        <span>exámenes</span>
      </div>
      <div class="share-stat">
        <strong>${shared.state.autoStudy?.enabled ? 'Sí' : 'No'}</strong>
        <span>reserva auto</span>
      </div>
    </div>
    <p class="share-import-text">
      Puedes guardar este plan en un perfil nuevo (recomendado) o sustituir el plan del
      perfil activo «${escapeHtml(current.name)}». Se importarán los bloques y la
      configuración de reserva automática.
    </p>
    <div class="share-import-actions">
      <button type="button" class="btn btn-primary" data-share-action="import-new">
        <svg class="icon" aria-hidden="true"><use href="#i-plus"></use></svg>
        Crear perfil nuevo con este plan
      </button>
      <button type="button" class="btn btn-ghost" data-share-action="import-overwrite">
        Sustituir el plan de «${escapeHtml(current.name)}»
      </button>
      <button type="button" class="btn btn-ghost" data-share-action="import-cancel">
        Cancelar
      </button>
    </div>`;
}

function setShareStatus(message, tone = '') {
  const status = $('#shareStatus');
  if (!status) return;
  status.textContent = message;
  status.className = `share-status${tone ? ` is-${tone}` : ''}`;
}

async function openShareDialog() {
  const profile = getActiveProfile();
  if (!profile) return;
  try {
    const payload = await encodeSharePayload(profile.name, state);
    const url = buildShareUrl(payload);
    renderShareDialogShare(profile, url);
    if (!shareDialog.open) shareDialog.showModal();
  } catch {
    showToast('No se pudo preparar el enlace para compartir');
  }
}

function uniqueSharedProfileName(baseName) {
  const cleanBase = normalizeProfileName(baseName) || 'Plan compartido';
  const lower = (value) => value.toLocaleLowerCase('es');
  if (!profiles.some((profile) => lower(profile.name) === lower(cleanBase))) {
    return cleanBase;
  }
  for (let index = 2; index < 100; index += 1) {
    const suffix = ` (${index})`;
    const candidate = normalizeProfileName(
      cleanBase.slice(0, 24 - suffix.length) + suffix,
    );
    if (!profiles.some((profile) => lower(profile.name) === lower(candidate))) {
      return candidate;
    }
  }
  return normalizeProfileName(`Compartido ${Date.now().toString().slice(-4)}`);
}

function finishSharedImport() {
  pendingSharedPlan = null;
  clearShareHash();
  shareDialogMode = 'done';
  if (shareDialog.open) shareDialog.close();
}

function closeShareDialog() {
  if (shareDialogMode === 'import') {
    pendingSharedPlan = null;
    clearShareHash();
  }
  if (shareDialog.open) shareDialog.close();
}

function importSharedPlanAsNewProfile() {
  if (!pendingSharedPlan) return;
  persist();
  const name = uniqueSharedProfileName(pendingSharedPlan.profileName);
  const id = generateProfileId();
  profiles.push({ id, name, createdAt: new Date().toISOString() });
  saveProfileState(id, normalizeState(clone(pendingSharedPlan.state)));
  saveProfiles();

  activeProfileId = id;
  saveActiveProfileId();
  state = loadProfileState(id);
  resetPlannerViewToToday();
  renderProfileUi();
  renderAutoControls();
  renderLive();
  finishSharedImport();
  showToast(`Plan importado en el perfil «${name}»`);
}

function importSharedPlanOverwriteCurrent() {
  if (!pendingSharedPlan) return;
  const current = getActiveProfile();
  const confirmed = window.confirm(
    `¿Sustituir el plan del perfil «${current.name}» por el plan compartido? Se perderán los bloques y ajustes actuales de este perfil.`,
  );
  if (!confirmed) return;

  state = normalizeState(clone(pendingSharedPlan.state));
  resetPlannerViewToToday();
  persist();
  renderAutoControls();
  renderLive();
  finishSharedImport();
  showToast('Plan importado en el perfil actual');
}

async function handleSharedHash() {
  const rawHash = window.location.hash.slice(1);
  if (!rawHash) return;
  const params = new URLSearchParams(rawHash);
  const payload = params.get('plan');
  if (!payload) return;
  if (shareDialog.open) return;

  const requestId = ++sharedHashRequestId;
  try {
    const shared = await decodeSharePayload(payload);
    if (requestId !== sharedHashRequestId) return;
    const currentPayload = new URLSearchParams(
      window.location.hash.slice(1),
    ).get('plan');
    if (currentPayload !== payload) return;
    pendingSharedPlan = shared;
    renderShareDialogImport(shared);
    if (!shareDialog.open) shareDialog.showModal();
  } catch {
    if (requestId !== sharedHashRequestId) return;
    clearShareHash();
    showToast('El enlace del plan no es válido o está incompleto');
  }
}

/* ---------- Event listeners ---------- */

calendar.addEventListener('click', (event) => {
  if (viewMode === 'twoMonths') {
    const examChip = event.target.closest('.month-event--exam');
    if (examChip) {
      const exam = state.blocks.find((block) => block.id === examChip.dataset.examId);
      if (exam) openBlockDialog({ mode: 'edit', block: exam });
      return;
    }
    const planChip = event.target.closest('.month-event--plan');
    if (planChip) {
      goToWeekOfDate(planChip.dataset.planDate);
      return;
    }
    const cell = event.target.closest('.month-cell');
    if (cell && !cell.classList.contains('is-outside')) {
      goToWeekOfDate(cell.dataset.date);
    }
    return;
  }

  const mobileDayTab = event.target.closest('.mobile-day-tab');
  if (mobileDayTab) {
    mobileSelectedDay = weekdayFromISO(mobileDayTab.dataset.mobileDate);
    renderLive();
    return;
  }

  const mobileAdd = event.target.closest('[data-mobile-add]');
  if (mobileAdd) {
    const dateISO = mobileAdd.dataset.mobileAdd;
    openBlockDialog({
      mode: 'create',
      prefill: {
        day: weekdayFromISO(dateISO),
        date: dateISO,
        start: '16:00',
        end: '17:00',
      },
    });
    return;
  }

  const mobileBlock = event.target.closest('.mobile-block');
  if (mobileBlock) {
    if (mobileBlock.dataset.plan === 'true') return;
    const blockId = mobileBlock.dataset.blockId;
    if (mobileBlock.dataset.auto === 'true') {
      const dateISO = mobileBlock.dataset.date;
      const autoBlock = generateAutoBlocksForDate(state, dateISO).find(
        (block) => block.id === blockId,
      );
      if (autoBlock) openBlockDialog({ mode: 'create', prefill: autoBlock });
      return;
    }
    const block = state.blocks.find((item) => item.id === blockId);
    if (block) openBlockDialog({ mode: 'edit', block });
    return;
  }

  const blockEl = event.target.closest('.block');
  if (blockEl) {
    event.stopPropagation();
    if (blockEl.dataset.plan === 'true') return;

    const blockId = blockEl.dataset.blockId;
    if (blockEl.dataset.auto === 'true') {
      const dateISO = blockEl.dataset.date;
      const autoBlock = generateAutoBlocksForDate(state, dateISO).find(
        (block) => block.id === blockId,
      );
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
  const dateISO = dayCol.dataset.date;
  const now = new Date();
  const plans = buildStudyPlans(state, now);
  const weekData = buildWeekData(plans, now);
  const range = weekData.range;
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
      date: dateISO,
      start: fromMinutes(startMinutes),
      end: fromMinutes(endMinutes),
    },
  });
});

viewWeekBtn.addEventListener('click', () => setViewMode('week'));
viewMonthsBtn.addEventListener('click', () => setViewMode('twoMonths'));

prevPeriodBtn.addEventListener('click', () => {
  if (viewMode === 'week') weekStart = addDaysDate(weekStart, -7);
  else twoMonthStart = addMonthsDate(twoMonthStart, -1);
  calendarScroll.scrollLeft = 0;
  renderLive();
});

nextPeriodBtn.addEventListener('click', () => {
  if (viewMode === 'week') weekStart = addDaysDate(weekStart, 7);
  else twoMonthStart = addMonthsDate(twoMonthStart, 1);
  calendarScroll.scrollLeft = 0;
  renderLive();
});

todayBtn.addEventListener('click', () => {
  const today = new Date();
  weekStart = startOfWeekDate(today);
  twoMonthStart = startOfMonthDate(today);
  mobileSelectedDay = getTodayWeekday();
  calendarScroll.scrollLeft = 0;
  renderLive();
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

planList.addEventListener('click', (event) => {
  const editButton = event.target.closest('[data-plan-exam-id]');
  if (editButton) {
    const exam = state.blocks.find(
      (block) => block.id === editButton.dataset.planExamId,
    );
    if (exam) openBlockDialog({ mode: 'edit', block: exam });
    return;
  }
  const sessionButton = event.target.closest('.plan-session-btn');
  if (sessionButton) {
    goToWeekOfDate(sessionButton.dataset.planDate);
  }
});

addBtn.addEventListener('click', () => {
  openBlockDialog({
    mode: 'create',
    prefill: { day: getTodayWeekday(), start: '16:00', end: '17:00' },
  });
});

addExamBtn.addEventListener('click', () => {
  openBlockDialog({
    mode: 'create',
    prefill: {
      type: 'examen',
      day: getTodayWeekday(),
      start: '09:00',
      end: '10:30',
    },
  });
});

printBtn.addEventListener('click', () => window.print());

resetBtn.addEventListener('click', () => {
  const profile = getActiveProfile();
  const confirmed = window.confirm(
    `¿Quieres restablecer el plan de ejemplo del perfil «${profile?.name || ''}»? Se borrarán los bloques y ajustes guardados de este perfil.`,
  );
  if (!confirmed) return;
  state = normalizeState(clone(DEFAULT_STATE));
  resetPlannerViewToToday();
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

function syncDateToDay() {
  if (isValidDateISO(fDate.value)) {
    setSelectedFormDays([weekdayFromISO(fDate.value)]);
  }
}

fDate.addEventListener('input', syncDateToDay);
fDate.addEventListener('change', syncDateToDay);

blockForm.addEventListener('input', () => {
  if (!formError.hidden) clearFormError();
});

blockForm.addEventListener('submit', (event) => {
  event.preventDefault();
  clearFormError();

  const checkedType = typeOptions.querySelector('input[name="type"]:checked');
  const type = checkedType ? checkedType.value : 'clase';

  if (type === 'examen' && !isValidDateISO(fDate.value)) {
    showFormError('Indica la fecha del examen para calcular el plan de estudio.', 'date');
    return;
  }

  let selectedDays;
  if (type === 'examen') {
    selectedDays = [weekdayFromISO(fDate.value)];
  } else {
    selectedDays = getSelectedFormDays();
    if (selectedDays.length === 0) {
      showFormError('Selecciona al menos un día.', 'days');
      return;
    }
  }

  const wasEditing = Boolean(editingId);
  const originalBlock = wasEditing
    ? state.blocks.find((block) => block.id === editingId)
    : null;
  let primaryDay = selectedDays[0];
  let extraDays = selectedDays.slice(1);

  if (
    originalBlock &&
    selectedDays.includes(Number(originalBlock.day)) &&
    type !== 'examen'
  ) {
    primaryDay = Number(originalBlock.day);
    extraDays = selectedDays.filter((day) => day !== primaryDay);
  }

  const result = validateBlock({
    title: fTitle.value,
    type,
    subject: fSubject.value,
    day: primaryDay,
    start: fStart.value,
    end: fEnd.value,
    location: fLocation.value,
    notes: fNotes.value,
    date: type === 'examen' ? fDate.value : '',
    studyHours: type === 'examen' ? fStudyHours.value : '',
  });

  if (!result.ok) {
    showFormError(result.error, result.field);
    return;
  }

  const savedBlock = result.block;

  if (wasEditing) {
    const index = state.blocks.findIndex((block) => block.id === editingId);
    if (index !== -1) {
      state.blocks[index] = { id: editingId, ...savedBlock };
    }
  } else {
    state.blocks.push({ id: createId(), ...savedBlock });
  }

  for (const day of extraDays) {
    state.blocks.push({ id: createId(), ...savedBlock, day });
  }

  persist();
  closeBlockDialog();

  if (savedBlock.type === 'examen' && isValidDateISO(savedBlock.date)) {
    const examDate = parseLocalDate(savedBlock.date);
    mobileSelectedDay = weekdayFromISO(savedBlock.date);
    if (viewMode === 'week') weekStart = startOfWeekDate(examDate);
    else twoMonthStart = startOfMonthDate(examDate);
  }

  renderLive();

  let toastMessage;
  if (savedBlock.type === 'examen') {
    toastMessage = wasEditing ? 'Examen actualizado' : 'Examen añadido';
  } else if (selectedDays.length > 1) {
    toastMessage = wasEditing
      ? `Bloque guardado en ${selectedDays.length} días`
      : `Bloque añadido a ${selectedDays.length} días`;
  } else {
    toastMessage = wasEditing ? 'Bloque actualizado' : 'Bloque añadido';
  }
  showToast(toastMessage);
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

profileMenuBtn.addEventListener('click', openProfileDialog);

closeProfileDialogBtn.addEventListener('click', () => profileDialog.close());

profileDialog.addEventListener('click', (event) => {
  if (event.target === profileDialog) profileDialog.close();
});

profileDialog.addEventListener('close', clearProfileError);

profileList.addEventListener('click', (event) => {
  const deleteButton = event.target.closest('[data-profile-delete]');
  if (deleteButton) {
    if (!deleteButton.disabled) deleteProfile(deleteButton.dataset.profileDelete);
    return;
  }
  const selectButton = event.target.closest('[data-profile-select]');
  if (selectButton) {
    switchProfile(selectButton.dataset.profileSelect);
  }
});

newProfileForm.addEventListener('submit', (event) => {
  event.preventDefault();
  clearProfileError();
  createProfile(newProfileName.value);
});

newProfileName.addEventListener('input', () => {
  if (!profileError.hidden) clearProfileError();
});

sharePlanBtn.addEventListener('click', openShareDialog);
closeShareDialogBtn.addEventListener('click', closeShareDialog);
shareDialog.addEventListener('click', (event) => {
  if (event.target === shareDialog) closeShareDialog();
});
shareDialog.addEventListener('close', () => {
  if (shareDialog.open) return;
  if (shareDialogMode === 'import') {
    pendingSharedPlan = null;
    clearShareHash();
  }
  shareDialogMode = null;
  shareDialogContent.innerHTML = '';
});
shareDialogContent.addEventListener('click', async (event) => {
  if (event.target.id === 'shareLinkInput') {
    event.target.select();
    return;
  }
  const button = event.target.closest('[data-share-action]');
  if (!button) return;
  const action = button.dataset.shareAction;

  if (action === 'copy') {
    const url = $('#shareLinkInput')?.value || '';
    const copied = await copyTextToClipboard(url);
    setShareStatus(
      copied
        ? 'Enlace copiado al portapapeles.'
        : 'No se pudo copiar. Selecciona el enlace y cópialo manualmente.',
      copied ? 'ok' : 'error',
    );
    if (copied) showToast('Enlace copiado');
    return;
  }

  if (action === 'native') {
    const url = $('#shareLinkInput')?.value || '';
    if (!url) return;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Plan de Estudio',
          text: `Plan de estudio de ${getActiveProfile().name}`,
          url,
        });
        setShareStatus('Plan compartido.', 'ok');
      } catch (error) {
        if (error?.name === 'AbortError') return;
        const copied = await copyTextToClipboard(url);
        setShareStatus(
          copied
            ? 'No se pudo abrir el menú de compartir; enlace copiado.'
            : 'No se pudo compartir el enlace.',
          copied ? 'ok' : 'error',
        );
      }
    } else {
      const copied = await copyTextToClipboard(url);
      setShareStatus(
        copied ? 'Enlace copiado al portapapeles.' : 'No se pudo compartir el enlace.',
        copied ? 'ok' : 'error',
      );
    }
    return;
  }

  if (action === 'import-new') {
    importSharedPlanAsNewProfile();
    return;
  }
  if (action === 'import-overwrite') {
    importSharedPlanOverwriteCurrent();
    return;
  }
  if (action === 'import-cancel') {
    closeShareDialog();
  }
});

window.addEventListener('hashchange', () => {
  if (window.location.hash.startsWith('#plan=')) handleSharedHash();
});

window.addEventListener('storage', (event) => {
  if (event.key === null) {
    initializeProfiles();
    resetPlannerViewToToday();
    renderProfileUi();
    renderAutoControls();
    renderLive();
    return;
  }
  if (!event.key || event.key === LEGACY_STORAGE_KEY) return;

  const activeDataKey = profileDataKey(activeProfileId);
  if (
    event.key !== PROFILES_KEY &&
    event.key !== ACTIVE_PROFILE_KEY &&
    event.key !== activeDataKey
  ) {
    return;
  }

  const storedProfiles = readProfilesFromStorage();
  if (!storedProfiles) return;

  profiles = storedProfiles;
  let storedActive = null;
  try {
    storedActive = window.localStorage.getItem(ACTIVE_PROFILE_KEY);
  } catch {
    storedActive = null;
  }
  const nextActive = profiles.some((profile) => profile.id === storedActive)
    ? storedActive
    : profiles[0].id;
  const profileChanged = nextActive !== activeProfileId;
  activeProfileId = nextActive;
  saveActiveProfileId();
  state = loadProfileState(activeProfileId);
  if (profileChanged) resetPlannerViewToToday();
  renderProfileUi();
  renderAutoControls();
  renderLive();
});

const mobileLayoutQuery = window.matchMedia('(max-width: 720px)');
if (typeof mobileLayoutQuery.addEventListener === 'function') {
  mobileLayoutQuery.addEventListener('change', () => renderLive());
}

/* ---------- PWA install ---------- */

function isStandaloneMode() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isIosDevice() {
  return (
    /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
  );
}

function setInstallStatus(message, tone = '') {
  installStatus.textContent = message;
  installStatus.className = `install-status${tone ? ` is-${tone}` : ''}`;
}

function updateInstallUi() {
  installIosBtn.setAttribute('aria-controls', 'iosSteps');
  installAndroidBtn.setAttribute('aria-controls', 'androidSteps');

  if (isStandaloneMode()) {
    setInstallStatus(
      'Ya estás usando la app instalada en este dispositivo.',
      'ready',
    );
    installAndroidBtn.disabled = true;
    installIosBtn.disabled = true;
    iosSteps.hidden = true;
    androidSteps.hidden = true;
    return;
  }

  if (deferredInstallPrompt) {
    setInstallStatus(
      'Listo para instalar en este dispositivo. Pulsa «Instalar en Android» y confirma.',
      'ready',
    );
    return;
  }

  if (isIosDevice()) {
    setInstallStatus(
      'En iPhone/iPad se instala desde Safari con «Compartir → Añadir a pantalla de inicio».',
      'ready',
    );
    return;
  }

  setInstallStatus(
    'Abre esta web en Chrome (Android) o Safari (iPhone/iPad) para instalarla como app. También puedes consultar los pasos en los botones.',
  );
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  updateInstallUi();
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  setInstallStatus(
    'App instalada correctamente. Ya puedes abrirla desde tu pantalla de inicio.',
    'ready',
  );
  installAndroidBtn.disabled = true;
  installIosBtn.disabled = true;
  iosSteps.hidden = true;
  androidSteps.hidden = true;
  showToast('App instalada');
});

installAndroidBtn.addEventListener('click', async () => {
  if (isStandaloneMode()) return;

  if (deferredInstallPrompt) {
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    promptEvent.prompt();
    try {
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === 'accepted') {
        setInstallStatus(
          'Instalación aceptada. Busca «Plan Estudio» en tu pantalla de inicio.',
          'ready',
        );
        showToast('Instalando app…');
      } else {
        setInstallStatus(
          'Instalación cancelada. Puedes volver a intentarlo cuando quieras.',
        );
      }
    } catch {
      setInstallStatus(
        'No se pudo abrir la instalación. Usa el menú del navegador para instalar la app.',
        'error',
      );
    }
    return;
  }

  androidSteps.hidden = false;
  iosSteps.hidden = true;
  installAndroidBtn.setAttribute('aria-expanded', 'true');
  installIosBtn.setAttribute('aria-expanded', 'false');
  setInstallStatus(
    isIosDevice()
      ? 'En iPhone/iPad usa Safari → Compartir → Añadir a pantalla de inicio.'
      : 'Para instalar en Android, abre esta página en Chrome y elige el menú ⋮ → «Instalar app» o «Añadir a pantalla de inicio».',
  );
});

installIosBtn.addEventListener('click', () => {
  if (isStandaloneMode()) return;
  const willShow = iosSteps.hidden;
  iosSteps.hidden = !willShow;
  androidSteps.hidden = true;
  installIosBtn.setAttribute('aria-expanded', String(willShow));
  installAndroidBtn.setAttribute('aria-expanded', 'false');
  if (willShow) {
    setInstallStatus(
      'Sigue estos pasos en Safari para añadir la app a tu pantalla de inicio.',
      'ready',
    );
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

/* ---------- Init ---------- */

initializeProfiles();
renderProfileUi();
renderAutoControls();
renderLive();
updateInstallUi();
handleSharedHash();
