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
  dateOfWeekday,
  dayById,
  durationMinutes,
  formatDuration,
  formatTimeRange,
  fromMinutes,
  generateAutoBlocksForDate,
  generateAutoBlocksForWeek,
  getBlocksForDate,
  getCalendarRange,
  getExams,
  getMonthGridDates,
  getRecurringBlocks,
  getStatsFromBlocks,
  getUpcomingReminders,
  getWeekDateISOs,
  groupOverlapClusters,
  isDatedBlock,
  isTime,
  isValidDateISO,
  normalizeState,
  parseLocalDate,
  examStudyTitle,
  liveSkippedPlanSessions,
  planSessionKey,
  pruneSkippedPlanSessions,
  startOfMonthDate,
  startOfWeekDate,
  subjectColorTokens,
  toLocalDateISO,
  toMinutes,
  validateBlock,
  weekdayFromISO,
} from './logic.js';
import {
  ACTIVE_PROFILE_KEY,
  LEGACY_STORAGE_KEY,
  PROFILES_KEY,
  generateProfileId,
  getStoredActiveProfileId,
  initializeProfileStorage,
  loadProfileState,
  normalizeProfileName,
  profileDataKey,
  profileInitial,
  readProfilesFromStorage,
  saveActiveProfileIdToStorage,
  saveProfileState,
  saveProfilesToStorage,
} from './storage.js';
import {
  SharePayloadTooLargeError,
  decodeSharePayload,
  encodeSharePayload,
} from './sharing.js';

const BASE_HOUR_PX = 60; // Keep in sync with base --hour-height in styles.css
let currentHourPx = BASE_HOUR_PX;
let blockResizeInProgress = false;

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
    'Exámenes: indica la fecha para calcular cuándo y cuánto estudiar con tus huecos libres. Puedes ajustar horas objetivo, franja, límite diario y recibir un repaso final.',
  actividad:
    'Eventos que no son de estudio (entrenamiento, gimnasio, recados…). Ocupan tiempo y te ayudan a ver tu disponibilidad real.',
  estudio: 'Sesiones de estudio o repaso que quieres reservar.',
};

const MONTH_SHORT_FORMATTER = new Intl.DateTimeFormat('es-ES', { month: 'short' });
const MONTH_LONG_FORMATTER = new Intl.DateTimeFormat('es-ES', { month: 'long' });

const $ = (selector) => document.querySelector(selector);

const calendar = $('#calendar');
const calendarScroll = $('.calendar-scroll');
const searchInput = $('#searchInput');
const filterTypeSelect = $('#filterType');
const filterSubjectSelect = $('#filterSubject');
const subjectsBtn = $('#subjectsBtn');
const clearFiltersBtn = $('#clearFiltersBtn');
const subjectsDialog = $('#subjectsDialog');
const closeSubjectsDialogBtn = $('#closeSubjectsDialog');
const subjectsList = $('#subjectsList');
const weekStats = $('#weekStats');
const plannerCard = $('.planner-card');
const plannerTitleWrap = $('.planner-title-wrap');
const legend = $('.legend');
const plannerHint = $('.planner-hint');
const filtersWrap = $('.filters-wrap');
const filtersDetails = $('#filtersDetails');
const filterCount = $('#filterCount');
const typesHelp = $('#typesHelp');
const typesHelpBody = $('#typesHelpBody');
const viewWeekBtn = $('#viewWeekBtn');
const viewMonthsBtn = $('#viewMonthsBtn');
const prevPeriodBtn = $('#prevPeriodBtn');
const nextPeriodBtn = $('#nextPeriodBtn');
const todayBtn = $('#todayBtn');
const periodLabel = $('#periodLabel');
const plannerHintText = $('#plannerHintText');
const mobileScrollHint = $('#mobileScrollHint');

const autoEnabled = $('#autoEnabled');
const autoBody = $('#autoBody');
const autoSubject = $('#autoSubject');
const autoDays = $('#autoDays');
const autoStart = $('#autoStart');
const autoEnd = $('#autoEnd');
const autoNote = $('#autoNote');
const restoreAutoBtn = $('#restoreAutoBtn');

const examList = $('#examList');
const examCount = $('#examCount');
const planList = $('#planList');
const planCount = $('#planCount');

const addBtn = $('#addBtn');
const addExamBtn = $('#addExamBtn');
const printBtn = $('#printBtn');
const resetBtn = $('#resetBtn');
const notificationBtn = $('#notificationBtn');
const guideBtn = $('#guideBtn');
const guideDialog = $('#guideDialog');
const closeGuideDialogBtn = $('#closeGuideDialog');
const themeToggleBtn = $('#themeToggleBtn');
const themeIconUse = $('#themeIconUse');
const emptyOnboarding = $('#emptyOnboarding');
const emptyAddBtn = $('#emptyAddBtn');
const blockActionsDialog = $('#blockActionsDialog');
const blockActionsContent = $('#blockActionsContent');
const toast = $('#toast');
const installAndroidBtn = $('#installAndroidBtn');
const installIosBtn = $('#installIosBtn');
const installStatus = $('#installStatus');
const iosSteps = $('#iosSteps');
const androidSteps = $('#androidSteps');
const downloadSection = $('#descargar-app');
const footerInstallLink = $('#footerInstallLink');

const profileMenuBtn = $('#profileMenuBtn');
const profileAvatar = $('#profileAvatar');
const profileName = $('#profileName');
const profileDialog = $('#profileDialog');
const closeProfileDialogBtn = $('#closeProfileDialog');
const profileList = $('#profileList');
const newProfileForm = $('#newProfileForm');
const newProfileName = $('#newProfileName');
const profileError = $('#profileError');
const exportProfileBtn = $('#exportProfileBtn');
const importProfileBtn = $('#importProfileBtn');
const importProfileInput = $('#importProfileInput');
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
const repeatField = $('#repeatField');
const fRepeatWeekly = $('#fRepeatWeekly');
const fRepeatOnce = $('#fRepeatOnce');
const repeatHint = $('#repeatHint');
const fStart = $('#fStart');
const fEnd = $('#fEnd');
const fDate = $('#fDate');
const fStudyHours = $('#fStudyHours');
const fStudyWindowStart = $('#fStudyWindowStart');
const fStudyWindowEnd = $('#fStudyWindowEnd');
const fMaxDaily = $('#fMaxDaily');
const fStudyPlan = $('#fStudyPlan');
const studyPlanSwitch = $('#studyPlanSwitch');
const examPlanStatus = $('#examPlanStatus');
const examPlanBtn = $('#examPlanBtn');
const fReminder = $('#fReminder');
const examDateField = $('#examDateField');
const fLocation = $('#fLocation');
const fNotes = $('#fNotes');
const seriesOptions = $('#seriesOptions');
const seriesOptionsHint = $('#seriesOptionsHint');
const applySeriesCheckbox = $('#applySeriesCheckbox');
const formError = $('#formError');
const modalActions = blockForm.querySelector('.modal-actions');
const deleteBlockBtn = $('#deleteBlockBtn');
const deleteBlockBtnLabel = $('#deleteBlockBtnLabel');
const planSessionDialog = $('#planSessionDialog');
const planSessionContent = $('#planSessionContent');
const closeDialogBtn = $('#closeDialog');
const cancelBtn = $('#cancelBtn');
const saveBtn = $('#saveBtn');

let editingId = null;
let editingSeriesInfo = null;
let editingBlockOriginal = null;
let pendingAutoSuggestion = null;
// A date inside the week that "Solo esta semana" places the block in.
let repeatWeekDateISO = '';
let pendingPlanSuggestion = null;
let toastTimer = null;
let pageStale = false; // A change awaits renderLive (see the plan button).
let deferredInstallPrompt = null;
let pendingSharedPlan = null;
let shareDialogMode = null;
let sharedHashRequestId = 0;
let lastWeekRange = null;
let actionBlockId = null;
let longPressTimer = null;
let suppressClickUntil = 0;
const THEME_STORAGE_KEY = 'plan-estudio-theme-v1';

let viewMode = 'week'; // 'week' | 'twoMonths'
let activeFilterText = '';
let activeFilterType = '';
let activeFilterSubject = '';
let filterRenderTimer = null;
let liveRenderTimer = null;
let lastSubjectOptionsKey = '';
let weekStart = startOfWeekDate(new Date());
let twoMonthStart = startOfMonthDate(new Date());
let mobileSelectedDay = weekdayFromISO(toLocalDateISO(new Date()));

function isMobileLayout() {
  return window.matchMedia('(max-width: 920px)').matches;
}

function isElementVisible(el) {
  if (!el || !el.isConnected) return false;
  if (el.hidden || el.closest('[hidden]')) return false;
  const closedDetails = el.closest('details:not([open])');
  if (closedDetails && !el.closest('summary')) return false;
  const styles = getComputedStyle(el);
  if (styles.display === 'none' || styles.visibility === 'hidden') return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

// The browser blurs focus before the breakpoint media query handler runs when
// the media query hides the focused node, so remember the last focused node.
let lastFocusedElement = null;
document.addEventListener('focusin', (event) => {
  lastFocusedElement = event.target instanceof Element ? event.target : null;
});
document.addEventListener(
  'pointerdown',
  () => {
    lastFocusedElement = null;
  },
  true,
);

// The mobile layout keeps DOM order equal to visual order: title, toolbar,
// calendar, summary, filters and help. Legend and hint fold into «Tipos y ayuda»
// and the summary/filters move after the calendar without recreating nodes.
let lastMobileLayout = null;

function syncResponsiveChrome() {
  const mobile = isMobileLayout();
  const changed = mobile !== lastMobileLayout;
  const active = document.activeElement;
  const focused =
    active && active !== document.body && active !== document.documentElement
      ? active
      : lastFocusedElement?.isConnected
        ? lastFocusedElement
        : null;
  const hadFocus = Boolean(focused);
  if (mobile && typesHelpBody) {
    if (legend?.parentElement !== typesHelpBody || plannerHint?.parentElement !== typesHelpBody) {
      typesHelpBody.append(legend, plannerHint);
    }
    if (weekStats && calendarScroll && weekStats.previousElementSibling !== calendarScroll) {
      calendarScroll.after(weekStats);
    }
    if (filtersWrap && typesHelp && filtersWrap.nextElementSibling !== typesHelp) {
      plannerCard.insertBefore(filtersWrap, typesHelp);
    }
  } else if (!mobile) {
    if (legend && plannerTitleWrap && legend.parentElement === typesHelpBody) {
      plannerTitleWrap.after(legend);
    }
    if (plannerHint && typesHelp) {
      plannerCard.insertBefore(plannerHint, typesHelp);
    }
    if (weekStats && plannerTitleWrap && weekStats.parentElement !== plannerTitleWrap) {
      plannerTitleWrap.append(weekStats);
    }
    if (filtersWrap && mobileScrollHint) {
      plannerCard.insertBefore(filtersWrap, mobileScrollHint);
    }
  }
  if (changed) {
    if (filtersDetails) filtersDetails.open = !mobile;
    if (typesHelp) typesHelp.open = false;
    lastMobileLayout = mobile;
  }
  // Moving a node drops focus to BODY; restore it, or its visible filters or
  // types-help counterpart when the disclosure summary/field changes visibility.
  if (hadFocus) {
    let target = focused;
    if (!isElementVisible(target)) {
      if (filtersWrap?.contains(target)) {
        target = mobile ? filtersWrap.querySelector('.filters-summary') : searchInput;
      } else if (typesHelp?.contains(target)) {
        target = mobile ? typesHelp.querySelector('.types-help-summary') : searchInput;
      }
    }
    if (target && target !== document.activeElement && isElementVisible(target)) {
      target.focus({ preventScroll: true });
    }
  }
}

let profiles = [];
let activeProfileId = null;
let state = normalizeState(clone(DEFAULT_STATE));

function saveProfiles() {
  return saveProfilesToStorage(profiles);
}

function saveActiveProfileId() {
  saveActiveProfileIdToStorage(activeProfileId);
}

function initializeProfiles() {
  const snapshot = initializeProfileStorage();
  profiles = snapshot.profiles;
  activeProfileId = snapshot.activeProfileId;
  state = snapshot.state;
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
  if (state.skippedPlanSessions?.length) {
    state.skippedPlanSessions = liveSkippedPlanSessions(state);
  }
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
  // Non-breaking spaces keep «mes año» together when the range wraps on phones.
  const label = (date) => formatMonthYear(date).replace(' ', '\u00a0');
  return `${label(startDate)} – ${label(addMonthsDate(startDate, 1))}`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2200);
}

/* ---------- Filtros y estilos de materias ---------- */

function filterIsActive() {
  return Boolean(activeFilterText || activeFilterType || activeFilterSubject);
}

function matchesFilter(item) {
  if (!filterIsActive()) return true;
  const type = item?.type || '';
  const isAuto = Boolean(item?.auto);
  if (activeFilterType) {
    if (activeFilterType === 'auto') {
      if (!isAuto) return false;
    } else if (activeFilterType === 'estudio') {
      if (type !== 'estudio' || isAuto) return false;
    } else if (type !== activeFilterType) {
      return false;
    }
  }
  const subject = String(item?.subject || '').trim();
  if (activeFilterSubject && subject !== activeFilterSubject) return false;
  const query = activeFilterText.toLocaleLowerCase('es');
  if (query) {
    const haystack = [
      item?.title,
      item?.examTitle,
      item?.subject,
      item?.location,
      item?.notes,
      item?.type,
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase('es');
    if (!haystack.includes(query)) return false;
  }
  return true;
}

function updateFilterUi() {
  const activeCount = [activeFilterText, activeFilterType, activeFilterSubject].filter(
    Boolean,
  ).length;
  if (filterCount) {
    filterCount.hidden = activeCount === 0;
    filterCount.textContent = activeCount === 1 ? '1 activo' : `${activeCount} activos`;
  }
  if (!clearFiltersBtn) return;
  clearFiltersBtn.hidden = !filterIsActive();
}

function resetFilters() {
  activeFilterText = '';
  activeFilterType = '';
  activeFilterSubject = '';
  if (searchInput) searchInput.value = '';
  if (filterTypeSelect) filterTypeSelect.value = '';
  if (filterSubjectSelect) filterSubjectSelect.value = '';
  updateFilterUi();
}

function getKnownSubjects() {
  const subjects = new Set();
  for (const block of state.blocks || []) {
    if (block.subject) subjects.add(block.subject);
  }
  if (state.autoStudy?.subject) subjects.add(state.autoStudy.subject);
  for (const subject of Object.keys(state.subjectStyles || {})) {
    if (subject) subjects.add(subject);
  }
  return [...subjects].sort((a, b) => a.localeCompare(b, 'es'));
}

function syncFilterSubjectOptions() {
  const subjects = getKnownSubjects();
  const key = subjects.join('\u0001');
  if (key !== lastSubjectOptionsKey) {
    lastSubjectOptionsKey = key;
    filterSubjectSelect.innerHTML =
      '<option value="">Todas las materias</option>' +
      subjects
        .map(
          (subject) =>
            `<option value="${escapeHtml(subject)}">${escapeHtml(subject)}</option>`,
        )
        .join('');
  }
  if (activeFilterSubject && !subjects.includes(activeFilterSubject)) {
    activeFilterSubject = '';
  }
  filterSubjectSelect.value = activeFilterSubject;
  updateFilterUi();
}

function defaultSubjectColor(subject) {
  const palette = [
    '#3b6ea5',
    '#b4483b',
    '#96621b',
    '#2f6b4f',
    '#2f7270',
    '#6b5b95',
    '#8a4f7d',
    '#4f6b2f',
  ];
  let hash = 0;
  for (const char of String(subject || '')) {
    hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  }
  return palette[hash % palette.length];
}

function getSubjectStyle(subject) {
  if (!subject) return null;
  return state.subjectStyles?.[subject] || null;
}

// Theme-aware inline variables for a personalised subject colour.
function subjectStyleVars(color) {
  const tokens = subjectColorTokens(color);
  if (!tokens) return '';
  return [
    `--subject-ink-light:${tokens.light.ink}`,
    `--subject-bg-light:${tokens.light.bg}`,
    `--subject-border-light:${tokens.light.border}`,
    `--subject-ink-dark:${tokens.dark.ink}`,
    `--subject-bg-dark:${tokens.dark.bg}`,
    `--subject-border-dark:${tokens.dark.border}`,
  ].join(';');
}

function renderSubjectsDialog() {
  const subjects = getKnownSubjects();
  if (subjects.length === 0) {
    subjectsList.innerHTML = `
      <li class="subjects-empty">
        Añade una materia a algún bloque para personalizar su color o etiqueta.
      </li>`;
    return;
  }
  subjectsList.innerHTML = subjects
    .map((subject) => {
      const style = getSubjectStyle(subject);
      const color = style?.color || defaultSubjectColor(subject);
      return `
        <li class="subject-row">
          <div class="subject-row-main">
            <span class="subject-color-preview" style="background:${color}" aria-hidden="true"></span>
            <strong>${escapeHtml(subject)}</strong>
          </div>
          <label class="subject-field">
            <span>Color</span>
            <input
              type="color"
              value="${color}"
              data-subject-color="${escapeHtml(subject)}"
              aria-label="Color de ${escapeHtml(subject)}"
            />
          </label>
          <label class="subject-field subject-field--tag">
            <span>Etiqueta</span>
            <input
              type="text"
              maxlength="16"
              value="${escapeHtml(style?.tag || '')}"
              placeholder="Ej. Examen"
              data-subject-tag="${escapeHtml(subject)}"
              aria-label="Etiqueta de ${escapeHtml(subject)}"
            />
          </label>
          <button
            type="button"
            class="icon-btn subject-reset-btn"
            data-subject-reset="${escapeHtml(subject)}"
            aria-label="Quitar personalización de ${escapeHtml(subject)}"
            title="Quitar personalización"
            ${style ? '' : 'disabled'}
          >
            <svg class="icon" aria-hidden="true"><use href="#i-x"></use></svg>
          </button>
        </li>`;
    })
    .join('');
}

function setSubjectStyle(subject, { color, tag }) {
  const cleanColor = /^#[0-9a-fA-F]{6}$/.test(color || '')
    ? color.toLowerCase()
    : '';
  const cleanTag = String(tag ?? '')
    .trim()
    .slice(0, 16);
  state.subjectStyles = state.subjectStyles || {};
  if (!cleanColor && !cleanTag) {
    delete state.subjectStyles[subject];
  } else {
    state.subjectStyles[subject] = { color: cleanColor, tag: cleanTag };
  }
  persist();
  renderSubjectsDialog();
  renderLive();
}

/* ---------- Week data ---------- */

function buildWeekData(plans, now) {
  const weekDates = getWeekDateISOs(toLocalDateISO(weekStart));
  const blocksByDate = new Map();
  const allBlocks = [];
  const allUnfiltered = [];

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
    const dateBlocks = [...manualBlocks, ...autoBlocks, ...planBlocks];
    allUnfiltered.push(...dateBlocks);
    const blocks = dateBlocks.filter(matchesFilter);
    blocksByDate.set(dateISO, blocks);
    allBlocks.push(...blocks);
  }

  return {
    weekDates,
    blocksByDate,
    allBlocks,
    range: getCalendarRange(allUnfiltered),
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
  viewWeekBtn.tabIndex = isWeek ? 0 : -1;
  viewMonthsBtn.tabIndex = isWeek ? -1 : 0;
  calendar.setAttribute('aria-labelledby', isWeek ? 'viewWeekBtn' : 'viewMonthsBtn');

  if (isWeek) {
    periodLabel.textContent = formatWeekRange(weekStart);
    plannerHintText.textContent = isMobileLayout()
      ? 'Elige un día en la tira superior y toca un bloque para editarlo. Mantén pulsado un bloque para duplicarlo, moverlo de día o borrarlo.'
      : 'Haz clic en un hueco para añadir un bloque o en un bloque para editarlo. Arrastra un bloque para moverlo de día u hora, o usa su borde inferior para cambiar la duración. Los bloques punteados son sugerencias.';
    calendarScroll.setAttribute(
      'aria-label',
      'Calendario semanal, desplázate horizontalmente si es necesario',
    );
  } else {
    periodLabel.textContent = formatTwoMonthRange(twoMonthStart);
    plannerHintText.textContent =
      'Vista de dos meses: consulta los exámenes y las sesiones de estudio planificadas. Haz clic en un día o en una sesión para abrir su semana.';
  }
}

// On narrow phones the two-month grid (7 × 44 px) scrolls sideways: say so
// visibly and in the region's name, only while it actually overflows.
function syncMonthsScrollHint() {
  const scrolls =
    viewMode === 'twoMonths' &&
    isMobileLayout() &&
    calendarScroll.scrollWidth > calendarScroll.clientWidth;
  mobileScrollHint.hidden = !scrolls;
  if (viewMode !== 'twoMonths') return;
  calendarScroll.setAttribute(
    'aria-label',
    scrolls
      ? 'Calendario de dos meses; desplázate horizontalmente para ver el domingo y haz clic en un día para abrir su semana'
      : 'Calendario de dos meses; haz clic en un día para abrir su semana',
  );
}

function renderBlock(block, range, { stacked = false } = {}) {
  const pxPerMinute = currentHourPx / 60;
  const start = toMinutes(block.start);
  const rangeStart = range.startHour * 60;
  const top = (start - rangeStart) * pxPerMinute;
  const minutes = Math.max(durationMinutes(block), 1);
  const height = Math.max(minutes * pxPerMinute, 22);

  const isPlan = block.type === 'plan';
  const isAuto = Boolean(block.auto);
  const isManual = !isPlan && !isAuto;
  const isOnce = isManual && block.type !== 'examen' && isDatedBlock(block);
  const subjectStyle = block.subject ? getSubjectStyle(block.subject) : null;
  const customSubject =
    !isPlan && !isAuto && subjectStyle?.color ? subjectStyle.color : '';
  const subjectVars = customSubject ? subjectStyleVars(customSubject) : '';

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
    if (block.subject) {
      metaParts.push(subjectStyle?.tag ? `${subjectStyle.tag} · ${block.subject}` : block.subject);
    }
    if (block.location) metaParts.push(block.location);
    if (block.type === 'examen' && isValidDateISO(block.date)) {
      metaParts.push(formatShortDate(block.date));
    }
  }
  const meta = metaParts.join(' · ');

  const dayName = dayById(block.day).name;
  const typeLabel = BLOCK_TYPES[block.type]?.label || 'Bloque';
  // Starts with the visible text (title, time, meta) so the name contains the label.
  const visibleText = `${block.title}, ${formatTimeRange(block.start, block.end)}${meta ? `, ${meta}` : ''}`;
  let ariaLabel;
  if (isPlan) {
    ariaLabel = `${visibleText}. ${dayName}. Sesión sugerida; pulsa para omitirla o editar el examen.`;
  } else if (isAuto) {
    ariaLabel = `${visibleText}. ${dayName}. ${typeLabel}, sugerencia automática; pulsa para fijarla o eliminarla.`;
  } else {
    const onceNote = isOnce ? ', solo esta semana' : '';
    ariaLabel = `${visibleText}. ${dayName}. ${typeLabel}${onceNote}. Pulsa para editar.`;
  }

  const occurrenceDate = block.occurrenceDate || block.date || '';
  const planKey = isPlan
    ? planSessionKey(block.examId, block.date, block.start)
    : '';

  return `
    <button
      type="button"
      class="block block--${block.type}${autoClass}${sizeClass}${stacked ? ' block--stacked' : ''}${isManual ? ' block--manual' : ''}${isOnce ? ' block--once' : ''}"
      data-block-id="${escapeHtml(block.id || '')}"
      data-auto="${isAuto ? 'true' : 'false'}"
      data-plan="${isPlan ? 'true' : 'false'}"
      data-plan-key="${escapeHtml(planKey)}"
      data-exam-id="${escapeHtml(block.examId || '')}"
      data-date="${occurrenceDate}"
      data-minutes="${minutes}"
      ${customSubject ? 'data-subject="true"' : ''}
      style="--top:${top};--height:${height};${subjectVars}"
      aria-label="${escapeHtml(ariaLabel)}"
      title="${escapeHtml(ariaLabel)}"
    >
      <span class="block-head">
        <svg class="icon block-icon" aria-hidden="true"><use href="#${iconId}"></use></svg>
        <span class="block-title">${escapeHtml(block.title)}</span>
        ${isOnce ? '<svg class="icon block-once-icon" aria-hidden="true"><use href="#i-calendar"></use></svg>' : ''}
      </span>
      <span class="block-time">${formatTimeRange(block.start, block.end)}</span>
      ${meta ? `<span class="block-meta">${escapeHtml(meta)}</span>` : ''}
      ${isManual ? '<span class="block-resize-handle" aria-hidden="true"></span>' : ''}
    </button>`;
}

function buildWeekCalendarHtml(ctx) {
  const { weekData } = ctx;
  const { weekDates, blocksByDate, range, todayISO } = weekData;
  lastWeekRange = range;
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
        <span class="day-head-name"><span class="day-head-label">${day.name}</span>${isToday ? '<span class="today-pill">Hoy</span>' : ''}</span>
        <span class="day-head-meta">${dateLabel} · ${countLabel}</span>
      </div>`;
  }

  const totalHours = range.endHour - range.startHour;
  const lineSlots = totalHours * 2;
  const gridLines = (() => {
    let lines = '<div class="day-lines" aria-hidden="true">';
    for (let slot = 0; slot < lineSlots; slot += 1) {
      const top = (slot * 100) / lineSlots;
      lines += `<span class="day-line${slot % 2 === 0 ? ' day-line--hour' : ''}" style="top:${top}%"></span>`;
    }
    return `${lines}</div>`;
  })();

  html += '</div><div class="calendar-body">';
  html += '<div class="time-gutter" aria-hidden="true">';

  for (let hour = range.startHour; hour <= range.endHour; hour += 1) {
    const top = (hour - range.startHour) * currentHourPx;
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
    const clusters = groupOverlapClusters(blocksByDate.get(dateISO));
    const isToday = dateISO === todayISO;
    const isWeekend = weekday >= 6;
    html += `<div class="day-col${isToday ? ' is-today' : ''}${isWeekend ? ' is-weekend' : ''}" data-day="${weekday}" data-date="${dateISO}" role="group" aria-label="${day.name} ${date.getDate()} ${monthShort(date)}">`;
    html += gridLines;
    if (clusters.length === 0) {
      html += `<span class="day-empty">${filterIsActive() ? 'Sin resultados' : 'Hueco libre'}</span>`;
    }
    for (const cluster of clusters) {
      if (cluster.length === 1) {
        html += renderBlock(cluster[0], range);
        continue;
      }
      const startMinutes = Math.min(...cluster.map((block) => toMinutes(block.start)));
      const endMinutes = Math.max(...cluster.map((block) => toMinutes(block.end)));
      const top = (startMinutes - range.startHour * 60) * (currentHourPx / 60);
      const spanMinutes = Math.max(15, endMinutes - startMinutes);
      html += `<div class="block-stack" data-minutes="${spanMinutes}" style="--top:${top}">`;
      for (const block of cluster) html += renderBlock(block, range, { stacked: true });
      html += '</div>';
    }
    html += '</div>';
  }

  html += '</div>';
  return html;
}

function blockContentHeight(el) {
  const style = getComputedStyle(el);
  let height =
    parseFloat(style.paddingTop) +
    parseFloat(style.paddingBottom) +
    parseFloat(style.borderTopWidth) +
    parseFloat(style.borderBottomWidth);
  let visible = 0;
  for (const child of el.children) {
    const childStyle = getComputedStyle(child);
    if (childStyle.position === 'absolute' || childStyle.display === 'none') continue;
    height += child.offsetHeight;
    visible += 1;
  }
  if (visible > 1) height += (parseFloat(style.rowGap) || 0) * (visible - 1);
  return height;
}

// One vertical scale for the whole week keeps every block aligned with its
// hour and tall enough for its wrapped text, so contiguous blocks never
// overlap at 100 % or 200 % text size. Content height (not the rendered
// min-height) also lets the grid shrink again when text or zoom returns.
function syncWeekHourScale() {
  let needed = BASE_HOUR_PX;
  for (const stack of calendar.querySelectorAll('.block-stack')) {
    const minutes = Number(stack.dataset.minutes);
    if (!Number.isFinite(minutes) || minutes <= 0) continue;
    const height = stack.offsetHeight + 2;
    if (height > 0) needed = Math.max(needed, Math.ceil((height * 60) / minutes));
  }
  for (const el of calendar.querySelectorAll('.block')) {
    if (el.closest('.block-stack')) continue;
    const minutes = Number(el.dataset.minutes);
    if (!Number.isFinite(minutes) || minutes <= 0) continue;
    const height = blockContentHeight(el) + 2;
    if (height > 0) needed = Math.max(needed, Math.ceil((height * 60) / minutes));
  }
  return needed;
}

let lastWeekCalendarCtx = null;
let weekScaleObserver = null;
let weekScaleFrame = 0;

function clearWeekScaleObserver() {
  if (weekScaleObserver) weekScaleObserver.disconnect();
  if (weekScaleFrame) cancelAnimationFrame(weekScaleFrame);
  weekScaleFrame = 0;
  lastWeekCalendarCtx = null;
}

// Text size (root font-size zoom) or a narrower column can grow a block after
// rendering; observe blocks and rescale the grid before they overlap.
function observeWeekScale() {
  if (typeof ResizeObserver !== 'function') return;
  if (!weekScaleObserver) {
    weekScaleObserver = new ResizeObserver(() => {
      if (blockResizeInProgress || !lastWeekCalendarCtx || weekScaleFrame) return;
      if (syncWeekHourScale() === currentHourPx) return;
      weekScaleFrame = requestAnimationFrame(() => {
        weekScaleFrame = 0;
        if (blockResizeInProgress || !lastWeekCalendarCtx) return;
        const focusedBlockId = calendar.contains(document.activeElement)
          ? document.activeElement.dataset.blockId
          : null;
        renderWeekCalendar(lastWeekCalendarCtx);
        if (focusedBlockId) restoreCalendarFocus(focusedBlockId);
      });
    });
  }
  weekScaleObserver.disconnect();
  for (const el of calendar.querySelectorAll('.block')) {
    weekScaleObserver.observe(el);
    for (const child of el.querySelectorAll('.block-head, .block-title, .block-time, .block-meta')) {
      weekScaleObserver.observe(child);
    }
  }
  for (const stack of calendar.querySelectorAll('.block-stack')) weekScaleObserver.observe(stack);
}

function renderWeekCalendar(ctx) {
  const { weekData } = ctx;
  const { range } = weekData;
  lastWeekCalendarCtx = ctx;
  lastWeekRange = range;
  const totalHours = range.endHour - range.startHour;
  calendar.style.setProperty('--total-hours', String(totalHours));

  let hourPx = BASE_HOUR_PX;
  for (let pass = 0; pass < 3; pass += 1) {
    currentHourPx = hourPx;
    calendar.style.setProperty('--hour-height', `${hourPx}px`);
    calendar.innerHTML = buildWeekCalendarHtml(ctx);
    const needed = syncWeekHourScale();
    if (needed <= hourPx) break;
    hourPx = needed;
  }
  observeWeekScale();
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
  // On mobile the whole day cell is the button, so events are decorative dots
  // and their summary goes into the day's accessible name. A short list below
  // the grid spells out the next exams and study sessions.
  const compact = isMobileLayout();
  const rangeStartISO = toLocalDateISO(twoMonthStart);
  const rangeEndISO = toLocalDateISO(addMonthsDate(twoMonthStart, 2));
  const summaryEvents = [];
  if (compact) {
    for (const block of state.blocks) {
      if (
        block.type !== 'examen' ||
        !isValidDateISO(block.date) ||
        block.date < todayISO ||
        block.date < rangeStartISO ||
        block.date >= rangeEndISO ||
        !matchesFilter(block)
      ) {
        continue;
      }
      summaryEvents.push({
        kind: 'exam',
        date: block.date,
        start: block.start,
        end: block.end,
        title: block.title,
        examId: block.id,
      });
    }
    for (const plan of plans) {
      for (const session of plan.sessions) {
        if (
          session.date < todayISO ||
          session.date < rangeStartISO ||
          session.date >= rangeEndISO ||
          !matchesFilter({
            type: 'plan',
            title: session.title,
            subject: session.subject,
          })
        ) {
          continue;
        }
        summaryEvents.push({
          kind: 'plan',
          date: session.date,
          start: session.start,
          end: session.end,
          title: session.title,
        });
      }
    }
    summaryEvents.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        toMinutes(a.start) - toMinutes(b.start) ||
        a.title.localeCompare(b.title, 'es'),
    );
  }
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
            (block) =>
              block.type === 'examen' &&
              block.date === dateISO &&
              matchesFilter(block),
          )
        : [];
      const sessionsInDay = inMonth
        ? (sessionsByDate.get(dateISO) || []).filter((session) =>
            matchesFilter({
              type: 'plan',
              title: session.title,
              subject: session.subject,
            }),
          )
        : [];
      const events = [
        ...examsInDay.map((block) => ({ kind: 'exam', block })),
        ...sessionsInDay.map((session) => ({ kind: 'plan', session })),
      ];
      const visibleEvents = events.slice(0, 3);
      const hiddenCount = events.length - visibleEvents.length;

      const routineTypes =
        inMonth && !filterIsActive()
          ? [
              ...new Set(
                getRecurringBlocks(state)
                  .filter((block) => Number(block.day) === weekday)
                  .map((block) => block.type),
              ),
            ]
          : [];

      html += `<div class="month-cell${inMonth ? '' : ' is-outside'}${isToday ? ' is-today' : ''}${isWeekend ? ' is-weekend' : ''}" data-date="${dateISO}">`;
      const eventSummary = compact
        ? [
            examsInDay.length &&
              `${examsInDay.length} ${examsInDay.length === 1 ? 'examen' : 'exámenes'}`,
            sessionsInDay.length &&
              `${sessionsInDay.length} ${sessionsInDay.length === 1 ? 'sesión' : 'sesiones'} de estudio`,
          ]
            .filter(Boolean)
            .join(', ')
        : '';
      const dayAriaLabel = inMonth
        ? `Abrir la semana del ${date.getDate()} de ${monthLong(date)}${eventSummary ? `: ${eventSummary}` : ''}`
        : `${date.getDate()} de ${monthLong(date)}`;
      html += `<button type="button" class="month-day" data-date="${dateISO}" aria-label="${escapeHtml(dayAriaLabel)}"${inMonth ? '' : ' tabindex="-1"'}><span class="month-day-num">${date.getDate()}</span></button>`;
      html += '<div class="month-events">';

      for (const event of visibleEvents) {
        if (compact) {
          html += `<span class="month-event month-event--${event.kind}"></span>`;
        } else if (event.kind === 'exam') {
          const block = event.block;
          const label = `Examen ${block.subject || block.title}`;
          html += `<button type="button" class="month-event month-event--exam" data-exam-id="${escapeHtml(block.id)}" title="${escapeHtml(`Examen: ${block.title} · ${formatTimeRange(block.start, block.end)}`)}" aria-label="${escapeHtml(`${label}, ${formatTimeRange(block.start, block.end)}`)}"><span class="month-event-title">${escapeHtml(label)}</span> <span class="month-event-time">${escapeHtml(block.start)}</span></button>`;
        } else {
          const session = event.session;
          html += `<button type="button" class="month-event month-event--plan" data-plan-date="${session.date}" title="${escapeHtml(`${session.title} · ${formatTimeRange(session.start, session.end)}`)}" aria-label="${escapeHtml(`${session.title}, ${formatTimeRange(session.start, session.end)}`)}"><span class="month-event-title">${escapeHtml(session.title)}</span> <span class="month-event-time">${escapeHtml(session.start)}</span></button>`;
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
        html += `<span class="month-routine" role="img" title="Rutina semanal: ${escapeHtml(routineLabel)}" aria-label="Rutina semanal: ${escapeHtml(routineLabel)}">${routineTypes
          .map((type) => `<span class="legend-dot type-${type}"></span>`)
          .join('')}</span>`;
      }

      html += '</div>';
    }

    html += '</div></section>';
  }

  if (compact) {
    const exams = summaryEvents.filter((item) => item.kind === 'exam');
    const sessions = summaryEvents.filter((item) => item.kind === 'plan');
    const chosenExams = exams.slice(0, 3);
    const chosenSessions = sessions.slice(0, Math.max(0, 3 - chosenExams.length));
    const visibleSummary = [...chosenExams, ...chosenSessions].sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        toMinutes(a.start) - toMinutes(b.start) ||
        a.title.localeCompare(b.title, 'es'),
    );
    const hiddenSummary = summaryEvents.length - visibleSummary.length;
    html += `
      <section class="months-summary" aria-labelledby="monthsSummaryTitle">
        <div class="months-summary-head">
          <h4 id="monthsSummaryTitle">Próximos exámenes y sesiones</h4>
          <ul class="months-legend" aria-label="Clave de formas">
            <li><span class="months-key months-key--exam" aria-hidden="true"></span>Examen</li>
            <li><span class="months-key months-key--plan" aria-hidden="true"></span>Sesión de estudio</li>
            <li><span class="months-key months-key--routine" aria-hidden="true"></span>Rutina semanal</li>
          </ul>
        </div>`;
    if (visibleSummary.length === 0) {
      html += `<p class="months-summary-empty">${
        filterIsActive()
          ? 'Sin resultados con el filtro.'
          : 'Sin exámenes ni sesiones en estos dos meses.'
      }</p>`;
    } else {
      html += '<ul class="months-summary-list">';
      for (const item of visibleSummary) {
        const dateLabel = formatSessionDate(item.date);
        const timeLabel = formatTimeRange(item.start, item.end);
        const kindLabel = item.kind === 'exam' ? 'Examen' : 'Sesión de estudio';
        html += `
          <li>
            <button
              type="button"
              class="months-summary-item months-summary-item--${item.kind}"
              ${item.kind === 'exam' ? `data-exam-id="${escapeHtml(item.examId)}"` : `data-plan-date="${escapeHtml(item.date)}"`}
            >
              <span class="months-summary-icon" aria-hidden="true">
                <svg class="icon"><use href="#${item.kind === 'exam' ? 'i-exam' : 'i-book'}"></use></svg>
              </span>
              <span class="months-summary-body">
                <strong>${escapeHtml(item.title)}</strong>
                <span class="months-summary-meta"><span class="months-summary-kind months-summary-kind--${item.kind}">${kindLabel}</span> · ${escapeHtml(dateLabel)} · ${escapeHtml(timeLabel)}</span>
              </span>
            </button>
          </li>`;
      }
      html += '</ul>';
      if (hiddenSummary > 0) {
        html += `<p class="months-summary-more">Y ${hiddenSummary} ${
          hiddenSummary === 1 ? 'evento más' : 'eventos más'
        } en el calendario.</p>`;
      }
    }
    html += '</section>';
  }

  html += '</div>';
  calendar.innerHTML = html;
}

function renderMobileBlock(block) {
  const isPlan = block.type === 'plan';
  const isAuto = Boolean(block.auto);
  const subjectStyle = block.subject ? getSubjectStyle(block.subject) : null;
  const customSubject =
    !isPlan && !isAuto && subjectStyle?.color ? subjectStyle.color : '';
  const subjectVars = customSubject ? subjectStyleVars(customSubject) : '';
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
    if (block.subject) {
      metaParts.push(subjectStyle?.tag ? `${subjectStyle.tag} · ${block.subject}` : block.subject);
    }
    if (block.location) metaParts.push(block.location);
    if (block.type === 'examen' && isValidDateISO(block.date)) {
      metaParts.push(formatShortDate(block.date));
    }
  }
  const meta = metaParts.join(' · ');

  const tags = [];
  if (isPlan) tags.push('Plan examen');
  else if (isAuto) tags.push('Auto');
  else if (block.type !== 'examen' && isDatedBlock(block)) tags.push('Solo esta semana');

  const occurrenceDate = block.occurrenceDate || block.date || '';
  const planKey = isPlan
    ? planSessionKey(block.examId, block.date, block.start)
    : '';

  return `
    <button
      type="button"
      class="mobile-block mobile-block--${block.type}${isAuto ? ' mobile-block--auto' : ''}${isPlan ? ' mobile-block--plan' : ''}"
      data-block-id="${escapeHtml(block.id || '')}"
      data-auto="${isAuto ? 'true' : 'false'}"
      data-plan="${isPlan ? 'true' : 'false'}"
      data-plan-key="${escapeHtml(planKey)}"
      data-exam-id="${escapeHtml(block.examId || '')}"
      data-date="${occurrenceDate}"
      ${customSubject ? 'data-subject="true"' : ''}
      style="${subjectVars}"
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
    </button>`;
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
        id="mobile-tab-${dateISO}"
        aria-selected="${isSelected}"
        aria-controls="mobileDayPanel"
        tabindex="${isSelected ? 0 : -1}"
        class="mobile-day-tab${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}${isWeekend ? ' is-weekend' : ''}"
        data-mobile-date="${dateISO}"
      >
        <span class="mobile-day-tab-name">${day.short}</span>
        <span class="mobile-day-tab-date">${date.getDate()}</span>
        <span class="sr-only"> de ${monthLong(date)}, ${countLabel}</span>
        <span class="mobile-day-tab-count" aria-hidden="true">${count > 0 ? count : '·'}</span>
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
    <section class="mobile-day-panel" id="mobileDayPanel" role="tabpanel" aria-labelledby="mobile-tab-${selectedDateISO}">
      <div class="mobile-day-head">
        <h3 class="mobile-day-title">${selectedDay.name} ${selectedDate.getDate()}</h3>
        <span class="mobile-day-summary">${summary}</span>
      </div>
      <div class="mobile-agenda">`;

  if (selectedBlocks.length === 0) {
    html += filterIsActive()
      ? `
      <div class="mobile-empty">
        <strong>Sin resultados</strong>
        <span>No hay bloques que coincidan con el filtro.</span>
      </div>`
      : `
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
    clearWeekScaleObserver();
    calendar.style.removeProperty('--total-hours');
    calendar.style.removeProperty('--hour-height');
    renderMonthsView(ctx);
    return;
  }
  if (isMobile) {
    clearWeekScaleObserver();
    calendar.style.removeProperty('--total-hours');
    calendar.style.removeProperty('--hour-height');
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
      <span class="stat-chip"><strong>${formatDuration(studyMinutes)}</strong> planificadas</span>
      <span class="stats-line">${examsInRange.length} ${examWord} · ${sessionsInRange.length} ${sessionWord} de repaso · ${formatDuration(studyMinutes)} planificadas</span>`;
    return;
  }

  const stats = getStatsFromBlocks(ctx.weekData.allBlocks);
  const blockWord = stats.totalBlocks === 1 ? 'bloque' : 'bloques';
  const examWord = stats.examCount === 1 ? 'examen' : 'exámenes';
  const examNote = stats.examCount > 0 ? ` · ${stats.examCount} ${examWord}` : '';
  weekStats.innerHTML = `
    <span class="stat-chip"><strong>${stats.totalBlocks}</strong> ${blockWord}</span>
    <span class="stat-chip"><strong>${formatDuration(stats.totalMinutes)}</strong> en total</span>
    <span class="stat-chip"><strong>${formatDuration(stats.studyMinutes)}</strong> de estudio</span>
    <span class="stat-chip"><strong>${stats.examCount}</strong> ${examWord}</span>
    <span class="stats-line">${stats.totalBlocks} ${blockWord} · ${formatDuration(stats.totalMinutes)}${examNote}</span>`;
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
    // The week on screen, so one-off blocks and removed suggestions count too.
    const weekISO = toLocalDateISO(weekStart);
    const autoBlocks = generateAutoBlocksForWeek(state, weekISO);
    const totalMinutes = autoBlocks.reduce(
      (sum, block) => sum + durationMinutes(block),
      0,
    );
    if (autoBlocks.length === 0) {
      className += ' is-warning';
      const allRemoved =
        generateAutoBlocksForWeek({ ...state, skippedAutoDates: [] }, weekISO).length > 0;
      text = allRemoved
        ? 'Has eliminado las sugerencias de esta semana.'
        : `No hay huecos libres de al menos ${MIN_AUTO_MINUTES} min en esa franja.`;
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
  const skippedCount = Array.isArray(state.skippedAutoDates)
    ? state.skippedAutoDates.length
    : 0;
  restoreAutoBtn.hidden = skippedCount === 0;
  restoreAutoBtn.textContent =
    skippedCount === 1
      ? 'Restaurar 1 sugerencia eliminada'
      : `Restaurar ${skippedCount} sugerencias eliminadas`;
}

function renderExams() {
  const allExams = getExams(state);
  const exams = allExams.filter(matchesFilter);
  examCount.textContent = String(exams.length);

  if (exams.length === 0) {
    const filteredOut = filterIsActive() && allExams.length > 0;
    examList.innerHTML = `
      <li class="exam-empty">
        <svg class="icon" aria-hidden="true"><use href="${
          filteredOut ? '#i-search' : '#i-calendar'
        }"></use></svg>
        <p>
          <strong>${filteredOut ? 'Sin resultados con el filtro' : 'Sin exámenes todavía'}</strong>
          <span>${
            filteredOut
              ? 'Prueba a cambiar la búsqueda o los filtros.'
              : 'Añade un examen con fecha para ver aquí la cuenta atrás.'
          }</span>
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
  if (plan.status === 'past') {
    return {
      text: 'El examen ya ha pasado: no quedan días previos para planificar estudio. Cambia la fecha del examen si quieres planificar estudio.',
      className: 'plan-summary is-warning',
    };
  }

  const autoLabel = plan.automaticTarget ? ' (auto)' : '';
  if (plan.status === 'full') {
    return {
      text: `${formatDuration(plan.targetMinutes)} objetivo${autoLabel} · ${plan.sessions.length} ${
        plan.sessions.length === 1 ? 'sesión' : 'sesiones'
      } · ${formatDuration(plan.availableMinutes)} libres antes del examen (franja ${plan.windowStart}–${plan.windowEnd}, máx. ${formatDuration(plan.maxDailyMinutes)}/día).`,
      className: 'plan-summary is-ok',
    };
  }
  if (plan.status === 'partial') {
    const skippedNote =
      plan.skippedSessionCount > 0
        ? ` (${plan.skippedSessionCount} ${
            plan.skippedSessionCount === 1 ? 'sesión omitida' : 'sesiones omitidas'
          })`
        : ' por falta de huecos';
    return {
      text: `Solo caben ${formatDuration(plan.scheduledMinutes)} de ${formatDuration(
        plan.targetMinutes,
      )} objetivo${autoLabel} · faltan ${formatDuration(plan.missingMinutes)}${skippedNote}.`,
      className: 'plan-summary is-warning',
    };
  }
  if (plan.skippedSessionCount > 0) {
    return {
      text: `Has omitido ${plan.skippedSessionCount} ${
        plan.skippedSessionCount === 1 ? 'sesión sugerida' : 'sesiones sugeridas'
      }. Puedes restaurarla${plan.skippedSessionCount === 1 ? '' : 's'} desde este panel.`,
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
  const allRelevantPlans = ctx.plans.filter((plan) => plan.status !== 'past');
  const relevantPlans = allRelevantPlans.filter((plan) =>
    matchesFilter({
      type: 'plan',
      title: plan.examTitle,
      subject: plan.subject,
    }),
  );
  const sessionCount = relevantPlans.reduce(
    (sum, plan) => sum + plan.sessions.length,
    0,
  );
  planCount.textContent = String(sessionCount);

  if (relevantPlans.length === 0) {
    const filteredOut = filterIsActive() && allRelevantPlans.length > 0;
    planList.innerHTML = `
      <div class="plan-empty">
        <svg class="icon" aria-hidden="true"><use href="${
          filteredOut ? '#i-search' : '#i-sparkles'
        }"></use></svg>
        <p>
          <strong>${filteredOut ? 'Sin resultados con el filtro' : 'Sin sesiones planificadas'}</strong>
          <span>${
            filteredOut
              ? 'Prueba a cambiar la búsqueda o los filtros.'
              : 'Añade un examen con fecha y calcularemos cuándo estudiar según tus huecos libres.'
          }</span>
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
              .map((session) => {
                const key = planSessionKey(plan.examId, session.date, session.start);
                const dateLabel = formatSessionDate(session.date);
                const timeLabel = formatTimeRange(session.start, session.end);
                return `
                  <li class="plan-session-row">
                    <button
                      type="button"
                      class="plan-session-btn"
                      data-plan-date="${session.date}"
                      title="Abrir la semana del ${escapeHtml(dateLabel)}"
                    >
                      <span>${escapeHtml(dateLabel)}</span>
                      <span class="plan-session-time">${escapeHtml(timeLabel)}</span>
                    </button>
                    <button
                      type="button"
                      class="plan-session-omit"
                      data-plan-omit="${escapeHtml(key)}"
                      aria-label="Omitir sesión del ${escapeHtml(dateLabel)}"
                      title="Omitir esta sesión"
                    >
                      <svg class="icon" aria-hidden="true"><use href="#i-x"></use></svg>
                    </button>
                  </li>`;
              })
              .join('')}</ul>`
          : '';
      const skippedForExam = plan.skippedSessionCount;
      const restoreHtml =
        skippedForExam > 0
          ? `<button type="button" class="link-btn plan-restore-btn" data-restore-plan-exam="${escapeHtml(plan.examId)}">Restaurar ${skippedForExam} ${
              skippedForExam === 1 ? 'sesión omitida' : 'sesiones omitidas'
            }</button>`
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
          ${restoreHtml}
        </article>`;
    })
    .join('');
}

function omitPlanSession(key) {
  if (!key) return;
  state.skippedPlanSessions = [
    ...new Set([...(state.skippedPlanSessions || []), key]),
  ].sort();
  persist();
  renderLive();
  showToast('Sesión omitida');
}

function restorePlanSessions(examId) {
  if (!examId) return;
  const prefix = `${examId}|`;
  state.skippedPlanSessions = (state.skippedPlanSessions || []).filter(
    (key) => !key.startsWith(prefix),
  );
  persist();
  renderLive();
  showToast('Sesiones restauradas');
}

function renderPlanSuggestionDialog() {
  if (!pendingPlanSuggestion) return;
  const { key, examId } = pendingPlanSuggestion;
  const exam = state.blocks.find((block) => block.id === examId);
  if (!exam) {
    planSessionDialog.close();
    return;
  }
  const parts = key.split('|');
  const dateISO = parts[1] || exam.date || '';
  const start = parts[2] || '';
  const plan = findExamPlan(examId);
  const session = plan?.sessions.find(
    (item) => planSessionKey(examId, item.date, item.start) === key,
  );
  const title = session?.title || examStudyTitle(exam);
  const dateLabel = isValidDateISO(dateISO) ? formatSessionDate(dateISO) : '';
  const timeLabel = session ? formatTimeRange(session.start, session.end) : start;

  planSessionContent.innerHTML = `
    <div class="action-sheet-head">
      <div>
        <p class="eyebrow">Sesión sugerida</p>
        <h2 id="planSessionTitle">${escapeHtml(title)}</h2>
      </div>
      <button type="button" class="icon-btn" data-plan-session-close aria-label="Cerrar sesión sugerida">
        <svg class="icon" aria-hidden="true"><use href="#i-x"></use></svg>
      </button>
    </div>
    <p class="plan-session-info">${escapeHtml(dateLabel)}${timeLabel ? ` · ${escapeHtml(timeLabel)}` : ''}</p>
    <p class="plan-session-text">
      Sesión propuesta para preparar «${escapeHtml(exam.title)}». Si la omites, dejará de
      ocupar tu calendario y podrás restaurarla desde el plan de estudio.
    </p>
    <div class="share-import-actions">
      <button type="button" class="btn btn-primary" data-plan-session-action="omit">Omitir esta sesión</button>
      <button type="button" class="btn btn-ghost" data-plan-session-action="edit">Editar examen</button>
      <button type="button" class="btn btn-ghost" data-plan-session-action="cancel">Cancelar</button>
    </div>`;
}

function findExamPlan(examId) {
  return buildStudyPlans(state, new Date()).find((plan) => plan.examId === examId);
}

function openPlanSuggestionDialog(key) {
  if (!key) return;
  const examId = String(key).split('|')[0];
  const exam = state.blocks.find((block) => block.id === examId);
  if (!exam) return;
  pendingPlanSuggestion = { key, examId };
  renderPlanSuggestionDialog();
  if (!planSessionDialog.open) planSessionDialog.showModal();
}

// Re-rendering the calendar drops the focused element: move focus to the same
// block if it is still shown, else to the selected day tab or the calendar.
function restoreCalendarFocus(blockId) {
  const target =
    (blockId && calendar.querySelector(`[data-block-id="${CSS.escape(blockId)}"]`)) ||
    calendar.querySelector('.mobile-day-tab[aria-selected="true"]') ||
    calendarScroll;
  target.focus();
}

// The sidebar lists are re-rendered too: keep focus on the same exam's button
// (e.g. after saving its card from there), like restoreCalendarFocus.
function focusedSidebarSelector() {
  const active = document.activeElement;
  const { examId, planExamId } = active?.dataset || {};
  if (examId && examList.contains(active)) {
    return `.exam-item[data-exam-id="${CSS.escape(examId)}"]`;
  }
  if (planExamId && planList.contains(active)) {
    return `[data-plan-exam-id="${CSS.escape(planExamId)}"]`;
  }
  return '';
}

function renderLive() {
  pageStale = false;
  syncFilterSubjectOptions();
  const now = new Date();
  const plans = buildStudyPlans(state, now);
  const ctx = {
    now,
    plans,
    weekData: viewMode === 'week' ? buildWeekData(plans, now) : null,
  };
  const focused = calendar.contains(document.activeElement) ? document.activeElement : null;
  const sidebarFocus = focusedSidebarSelector();
  renderPeriodControls();
  renderCalendar(ctx);
  syncMonthsScrollHint();
  if (focused) restoreCalendarFocus(focused.dataset.blockId);
  renderStats(ctx);
  renderExams();
  renderPlanCard(ctx);
  if (sidebarFocus) document.querySelector(sidebarFocus)?.focus();
  renderAutoNote();
  const isEmpty =
    state.blocks.length === 0 && !state.autoStudy.enabled && !filterIsActive();
  if (emptyOnboarding) emptyOnboarding.hidden = !isEmpty;
  if (plannerCard) plannerCard.classList.toggle('is-empty', isEmpty);
  document.body.classList.toggle('has-empty-plan', isEmpty);
  queueReminderRefresh();
}

/* ---------- Recordatorios locales ---------- */

let reminderTimers = new Map();
let reminderRefreshTimer = null;
const notifiedReminderKeys = new Set();

function notificationsSupported() {
  return typeof Notification !== 'undefined';
}

function updateNotificationUi() {
  if (!notificationBtn) return;
  if (!notificationsSupported()) {
    notificationBtn.textContent = 'Avisos no disponibles';
    notificationBtn.disabled = true;
    return;
  }
  const permission = Notification.permission;
  notificationBtn.disabled = false;
  if (permission === 'granted') {
    notificationBtn.textContent = 'Avisos activados';
    notificationBtn.setAttribute('aria-label', 'Avisos activados en este navegador');
  } else if (permission === 'denied') {
    notificationBtn.textContent = 'Avisos bloqueados';
    notificationBtn.setAttribute('aria-label', 'Avisos bloqueados en este navegador');
  } else {
    notificationBtn.textContent = 'Activar avisos';
    notificationBtn.setAttribute('aria-label', 'Activar avisos locales');
  }
}

function maybeRequestNotificationPermission() {
  if (!notificationsSupported()) return;
  if (Notification.permission === 'default') {
    Notification.requestPermission()
      .then(() => {
        updateNotificationUi();
        scheduleReminders();
      })
      .catch(() => {});
  }
}

async function showReminderNotification(reminder) {
  const iconHref = new URL('./icons/icon-192.png', window.location.href).href;
  const options = {
    body: reminder.body,
    icon: iconHref,
    badge: iconHref,
    tag: reminder.key,
    data: { url: new URL('./', window.location.href).href },
  };
  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(reminder.title, options);
        return;
      }
    }
  } catch {
    // Se intenta la API Notification directa como alternativa.
  }
  try {
    if (notificationsSupported() && Notification.permission === 'granted') {
      new Notification(reminder.title, options);
    }
  } catch {
    // Sin permisos o sin soporte de notificaciones.
  }
}

function clearReminderTimers() {
  for (const timer of reminderTimers.values()) clearTimeout(timer);
  reminderTimers.clear();
}

function scheduleReminders() {
  clearReminderTimers();
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  const now = new Date();
  const reminders = getUpcomingReminders(state, now, 21);
  for (const reminder of reminders) {
    if (notifiedReminderKeys.has(reminder.key)) continue;
    const delay = reminder.triggerAt.getTime() - now.getTime();
    if (delay <= 0) continue;
    const handle = window.setTimeout(() => {
      reminderTimers.delete(reminder.key);
      if (notifiedReminderKeys.has(reminder.key)) return;
      notifiedReminderKeys.add(reminder.key);
      if (notifiedReminderKeys.size > 200) {
        const oldest = notifiedReminderKeys.values().next().value;
        notifiedReminderKeys.delete(oldest);
      }
      showReminderNotification(reminder);
    }, delay);
    reminderTimers.set(reminder.key, handle);
  }
}

function queueReminderRefresh(delay = 400) {
  if (reminderRefreshTimer) clearTimeout(reminderRefreshTimer);
  reminderRefreshTimer = window.setTimeout(() => {
    reminderRefreshTimer = null;
    scheduleReminders();
  }, delay);
}

function scheduleLiveRender(delay = 160) {
  if (liveRenderTimer) clearTimeout(liveRenderTimer);
  liveRenderTimer = window.setTimeout(() => {
    liveRenderTimer = null;
    renderLive();
  }, delay);
}

/* ---------- Plantillas, onboarding y tema ---------- */

function templateBlock(overrides) {
  return {
    id: createId(),
    title: '',
    type: 'clase',
    subject: '',
    day: 1,
    start: '09:00',
    end: '10:30',
    location: '',
    notes: '',
    date: '',
    studyHours: null,
    seriesId: '',
    reminderMinutes: null,
    studyWindowStart: '',
    studyWindowEnd: '',
    maxDailyMinutes: null,
    ...overrides,
  };
}

function applyTemplate(templateId) {
  let blocks = [];
  let autoStudy = { ...state.autoStudy };

  if (templateId === 'universidad') {
    const mathSeries = createSeriesId();
    const physicsSeries = createSeriesId();
    blocks = [
      templateBlock({ title: 'Clase de Cálculo', type: 'clase', subject: 'Matemáticas', day: 1, start: '09:00', end: '10:30', location: 'Aula 1', seriesId: mathSeries }),
      templateBlock({ title: 'Clase de Cálculo', type: 'clase', subject: 'Matemáticas', day: 3, start: '09:00', end: '10:30', location: 'Aula 1', seriesId: mathSeries }),
      templateBlock({ title: 'Clase de Física', type: 'clase', subject: 'Física', day: 2, start: '11:00', end: '12:30', location: 'Laboratorio', seriesId: physicsSeries }),
      templateBlock({ title: 'Clase de Física', type: 'clase', subject: 'Física', day: 4, start: '11:00', end: '12:30', location: 'Laboratorio', seriesId: physicsSeries }),
      templateBlock({ title: 'Seminario', type: 'clase', subject: 'Historia', day: 5, start: '10:00', end: '11:30' }),
    ];
    autoStudy = { ...autoStudy, enabled: true, subject: 'Física', days: [1, 2, 3, 4, 5], start: '16:00', end: '18:00' };
  } else if (templateId === 'oposiciones') {
    const studySeries = createSeriesId();
    const trainingSeries = createSeriesId();
    for (const day of [1, 2, 3, 4, 5]) {
      blocks.push(templateBlock({ title: 'Estudio de temas', type: 'estudio', subject: 'Oposiciones', day, start: '08:30', end: '10:00', seriesId: studySeries }));
    }
    for (const day of [1, 3, 5]) {
      blocks.push(templateBlock({ title: 'Entrenamiento', type: 'actividad', subject: 'Deporte', day, start: '18:00', end: '19:00', location: 'Gimnasio', seriesId: trainingSeries }));
    }
    autoStudy = { ...autoStudy, enabled: true, subject: 'Oposiciones', days: [1, 2, 3, 4, 5], start: '10:30', end: '12:30' };
  } else if (templateId === 'entrenamiento') {
    const trainingSeries = createSeriesId();
    const studySeries = createSeriesId();
    for (const day of [1, 3, 5]) {
      blocks.push(templateBlock({ title: 'Entrenamiento', type: 'actividad', subject: 'Deporte', day, start: '18:00', end: '19:30', location: 'Gimnasio', seriesId: trainingSeries }));
    }
    blocks.push(templateBlock({ title: 'Carrera', type: 'actividad', subject: 'Deporte', day: 6, start: '10:00', end: '11:30', location: 'Parque' }));
    for (const day of [2, 4]) {
      blocks.push(templateBlock({ title: 'Estudio de Física', type: 'estudio', subject: 'Física', day, start: '17:00', end: '18:30', seriesId: studySeries }));
    }
    autoStudy = { ...autoStudy, enabled: true, subject: 'Física', days: [1, 2, 3, 4, 5, 6, 7], start: '16:00', end: '18:00' };
  } else {
    return;
  }

  state = normalizeState({
    schemaVersion: 2,
    blocks,
    autoStudy,
    subjectStyles: state.subjectStyles || {},
  });
  resetFilters();
  resetPlannerViewToToday();
  persist();
  renderAutoControls();
  renderLive();
  const names = {
    universidad: 'Universidad',
    oposiciones: 'Oposiciones',
    entrenamiento: 'Entrenamiento',
  };
  showToast(`Plantilla «${names[templateId]}» aplicada`);
}

function getStoredTheme() {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveStoredTheme(value) {
  try {
    if (value) window.localStorage.setItem(THEME_STORAGE_KEY, value);
    else window.localStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    // Sin persistencia de tema si el navegador lo bloquea.
  }
}

function applyTheme(preference) {
  const resolved =
    preference === 'dark' || preference === 'light'
      ? preference
      : window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
  document.documentElement.dataset.theme = resolved;
  if (themeIconUse) themeIconUse.setAttribute('href', resolved === 'dark' ? '#i-sun' : '#i-moon');
  if (themeToggleBtn) {
    themeToggleBtn.setAttribute('aria-label', resolved === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro');
    themeToggleBtn.setAttribute('aria-pressed', String(resolved === 'dark'));
  }
  return resolved;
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

function createSeriesId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `series-${crypto.randomUUID()}`;
  }
  return `series-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function getSeriesBlocks(seriesId) {
  if (!seriesId) return [];
  return state.blocks.filter((block) => block.seriesId === seriesId);
}

function updateTypeUI(type) {
  const safeType = Object.prototype.hasOwnProperty.call(BLOCK_TYPES, type) ? type : 'clase';
  const isExam = safeType === 'examen';
  examDateField.hidden = !isExam;
  daysField.hidden = isExam;
  repeatField.hidden = isExam;
  seriesOptions.hidden = isExam || !editingSeriesInfo;
  fTitle.placeholder = TYPE_PLACEHOLDERS[safeType];
  typeHint.textContent = TYPE_HINTS[safeType];
}

function clearFormError() {
  formError.hidden = true;
  formError.textContent = '';
  if (formError.parentElement !== modalActions) modalActions.prepend(formError);
  blockForm.querySelectorAll('[aria-invalid="true"]').forEach((element) => {
    element.removeAttribute('aria-invalid');
  });
  blockForm.querySelectorAll('[aria-describedby="formError"]').forEach((element) => {
    element.removeAttribute('aria-describedby');
  });
  fDays.classList.remove('is-invalid');
}

// The notice grows the sticky actions. focus() does not fire focusin on a
// field that already had it (e.g. Enter pressed in it), so keep it clear here.
// The message also sits right under the field it belongs to, so the error and
// the field are read together; the sticky actions stay visible below.
function positionFormErrorNear(element) {
  const anchor = element.closest('.field') || element;
  anchor.after(formError);
  return anchor;
}

function showFormError(message, field) {
  formError.textContent = message;
  formError.hidden = false;
  if (field === 'days' || field === 'day') {
    fDays.classList.add('is-invalid');
    fDays.setAttribute('aria-invalid', 'true');
    fDays.setAttribute('aria-describedby', 'formError');
    const firstDayInput = fDays.querySelector('input[type="checkbox"]');
    if (firstDayInput) {
      firstDayInput.setAttribute('aria-invalid', 'true');
      firstDayInput.setAttribute('aria-describedby', 'formError');
      firstDayInput.focus();
    }
    const anchor = positionFormErrorNear(fDays);
    keepClearOfActions(anchor, formError);
    return;
  }
  const fieldMap = {
    title: fTitle,
    subject: fSubject,
    start: fStart,
    end: fEnd,
    date: fDate,
    studyHours: fStudyHours,
    studyWindowStart: fStudyWindowStart,
    studyWindowEnd: fStudyWindowEnd,
    maxDailyMinutes: fMaxDaily,
    reminderMinutes: fReminder,
  };
  const target = fieldMap[field];
  if (target) {
    target.setAttribute('aria-invalid', 'true');
    target.setAttribute('aria-describedby', 'formError');
    target.focus();
    const anchor = positionFormErrorNear(target);
    keepClearOfActions(anchor, formError);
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
  fStudyWindowStart.value = isTime(source.studyWindowStart)
    ? source.studyWindowStart
    : '';
  fStudyWindowEnd.value = isTime(source.studyWindowEnd)
    ? source.studyWindowEnd
    : '';
  fMaxDaily.value =
    source.maxDailyMinutes !== null &&
    source.maxDailyMinutes !== undefined &&
    ['60', '90', '120', '180', '240'].includes(String(source.maxDailyMinutes))
      ? String(source.maxDailyMinutes)
      : '';
  fReminder.value =
    source.reminderMinutes !== null &&
    source.reminderMinutes !== undefined &&
    ['5', '10', '15', '30', '60', '1440'].includes(String(source.reminderMinutes))
      ? String(source.reminderMinutes)
      : '';
  fLocation.value = source.location || '';
  fNotes.value = source.notes || '';
}

// A saved exam's card shows its plan and a generate/regenerate action; new
// exams (or blocks turned into one) get the "Generar plan de estudio" switch.
// After a plan action, `result` leads the summary if it made sessions (else
// the summary says why); #examPlanStatus is a status region inside the card.
function renderExamPlanField(exam, result = '') {
  studyPlanSwitch.hidden = Boolean(exam);
  examPlanBtn.hidden = !exam;
  const plan = exam && findExamPlan(exam.id);
  // Same summary and warning style as the plan card.
  const summary = plan
    ? planSummary(plan)
    : {
        text: exam
          ? 'Este examen aún no tiene plan de estudio.'
          : 'Reparte sesiones de estudio en tus huecos libres antes del examen.',
        className: 'type-hint',
      };
  examPlanStatus.textContent =
    result && plan.sessions.length ? `${result}. ${summary.text}` : summary.text;
  examPlanStatus.className = summary.className;
  examPlanBtn.textContent = plan ? 'Regenerar plan' : 'Generar plan';
}

// occurrenceDate: date of the clicked calendar occurrence of a weekly block.
function openBlockDialog({ mode = 'create', block = null, prefill = null, occurrenceDate = '' } = {}) {
  clearFormError();
  blockForm.reset();
  editingId = mode === 'edit' && block ? block.id : null;
  editingSeriesInfo = null;
  editingBlockOriginal = null;
  pendingAutoSuggestion = null;
  applySeriesCheckbox.checked = false;

  if (mode === 'edit' && block) {
    editingBlockOriginal = {
      id: block.id,
      day: Number(block.day),
      seriesId: block.seriesId || '',
    };
    const group = block.seriesId ? getSeriesBlocks(block.seriesId) : [];
    if (group.length > 1) {
      editingSeriesInfo = {
        seriesId: block.seriesId,
        blockIds: group.map((item) => item.id),
        days: group.map((item) => Number(item.day)).sort((a, b) => a - b),
      };
    }
  }

  seriesOptions.hidden = !editingSeriesInfo;
  seriesOptionsHint.textContent = editingSeriesInfo
    ? `Este evento está en ${editingSeriesInfo.days.length} días. Marca la casilla para editar o eliminar todos los días a la vez.`
    : '';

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
  // New blocks repeat weekly by default (a prefilled date is just the clicked
  // day). Exams keep their own date field; other saved dated blocks are one-off.
  const once = mode === 'edit' && type !== 'examen' && isDatedBlock(source);
  fRepeatOnce.checked = once;
  fRepeatWeekly.checked = !once;
  repeatWeekDateISO =
    [source.date, occurrenceDate].find(isValidDateISO) || toLocalDateISO(weekStart);
  repeatHint.textContent = `«Solo esta semana» usa la semana que estás viendo (${formatWeekRange(
    startOfWeekDate(parseLocalDate(repeatWeekDateISO)),
  )}).`;
  renderExamPlanField(mode === 'edit' && block?.type === 'examen' ? block : null);
  const radio = typeOptions.querySelector(`input[name="type"][value="${type}"]`);
  if (radio) radio.checked = true;
  updateTypeUI(type);

  if (mode === 'edit') {
    dialogEyebrow.textContent = `${dayById(source.day).name} · ${formatTimeRange(source.start, source.end)}`;
    dialogTitle.textContent = 'Editar bloque';
    deleteBlockBtn.hidden = false;
    deleteBlockBtnLabel.textContent = 'Eliminar';
    saveBtn.textContent = 'Guardar cambios';
  } else if (isAutoPrefill) {
    pendingAutoSuggestion = {
      date: isValidDateISO(source.date) ? source.date : '',
      day: Number(source.day),
    };
    dialogEyebrow.textContent = 'Sugerencia automática';
    dialogTitle.textContent = 'Fijar bloque de estudio';
    deleteBlockBtn.hidden = false;
    deleteBlockBtnLabel.textContent = 'Eliminar sugerencia';
    saveBtn.textContent = 'Fijar bloque';
  } else {
    dialogEyebrow.textContent = 'Nuevo bloque';
    dialogTitle.textContent = 'Añadir al plan';
    deleteBlockBtn.hidden = true;
    deleteBlockBtnLabel.textContent = 'Eliminar';
    saveBtn.textContent = 'Guardar bloque';
  }

  if (!blockDialog.open) blockDialog.showModal();
  // Synchronous, so nothing typed right after opening can land in another field.
  fTitle.focus();
  if (mode === 'edit') fTitle.select();
}

function closeBlockDialog() {
  if (blockDialog.open) blockDialog.close();
}

/* ---------- Profile UI ---------- */

function clearProfileError() {
  profileError.hidden = true;
  profileError.textContent = '';
  newProfileName.removeAttribute('aria-invalid');
  newProfileName.removeAttribute('aria-describedby');
}

function showProfileError(message) {
  profileError.textContent = message;
  profileError.hidden = false;
  newProfileName.setAttribute('aria-invalid', 'true');
  newProfileName.setAttribute('aria-describedby', 'profileError');
}

function renderProfileBar() {
  const profile = getActiveProfile();
  if (!profile) return;
  profileAvatar.textContent = profileInitial(profile.name);
  profileName.textContent = profile.name;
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
  resetFilters();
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
  resetFilters();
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
    resetFilters();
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
      El enlace contiene una copia de este plan y el nombre del perfil
      (${escapeHtml(profile.name)}), comprimidos y codificados pero no cifrados.
      No incluye tus otros perfiles ni datos de la cuenta.
      Cualquiera que tenga el enlace puede leerlo e importarlo.
    </p>`;
}

function renderShareDialogImport(shared) {
  shareDialogMode = 'import';
  shareDialogEyebrow.textContent = 'Plan compartido';
  shareDialogTitle.textContent = 'Te han compartido un plan';
  const stats = summarizePlan(shared.state);
  const current = getActiveProfile();
  const blockWord = stats.blocks === 1 ? 'bloque' : 'bloques';
  const examWord = stats.exams === 1 ? 'examen' : 'exámenes';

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
        <span>${blockWord}</span>
      </div>
      <div class="share-stat">
        <strong>${stats.exams}</strong>
        <span>${examWord}</span>
      </div>
      <div class="share-stat">
        <strong>${shared.state.autoStudy?.enabled ? 'Sí' : 'No'}</strong>
        <span>reserva automática</span>
      </div>
    </div>
    <p class="share-import-text">
      Puedes guardar este plan en un perfil nuevo (recomendado) o sustituir los bloques del
      perfil activo «${escapeHtml(current.name)}». Se importarán los bloques y la
      configuración de reserva automática.
    </p>
    <div class="share-import-actions">
      <button type="button" class="btn btn-primary" data-share-action="import-new">
        <svg class="icon" aria-hidden="true"><use href="#i-plus"></use></svg>
        Crear perfil nuevo con este plan
      </button>
      <button type="button" class="btn btn-danger-ghost" data-share-action="import-overwrite">
        Sustituir los bloques de «${escapeHtml(current.name)}»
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
  } catch (error) {
    showToast(
      error instanceof SharePayloadTooLargeError
        ? `${error.message}; usa «Exportar JSON» en Perfiles`
        : 'No se pudo preparar el enlace para compartir',
    );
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
  if (profileDialog.open) profileDialog.close();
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
  resetFilters();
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
  resetFilters();
  resetPlannerViewToToday();
  persist();
  renderAutoControls();
  renderLive();
  finishSharedImport();
  showToast('Plan importado en el perfil actual');
}

/* ---------- Copia de seguridad JSON ---------- */

function exportProfileBackup() {
  const profile = getActiveProfile();
  if (!profile) return;
  const payload = {
    app: 'plan-estudio',
    version: 1,
    exportedAt: new Date().toISOString(),
    profileName: profile.name,
    plan: normalizeState(clone(state)),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const slug =
    profile.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'perfil';
  const link = document.createElement('a');
  link.href = url;
  link.download = `plan-estudio-${slug}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Copia de seguridad exportada');
}

const MAX_BACKUP_BYTES = 1024 * 1024;

async function handleImportBackupFile(file) {
  if (!file) return;
  if (file.size > MAX_BACKUP_BYTES) {
    showToast('El archivo de copia de seguridad es demasiado grande (máximo 1 MB)');
    return;
  }
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    let rawPlan = null;
    let importedName = '';
    if (parsed && typeof parsed === 'object') {
      if (parsed.plan && typeof parsed.plan === 'object') {
        rawPlan = parsed.plan;
        importedName = normalizeProfileName(parsed.profileName || parsed.name || '');
      } else if (Array.isArray(parsed.blocks)) {
        rawPlan = parsed;
      }
    }
    if (!rawPlan || !Array.isArray(rawPlan.blocks)) {
      throw new Error('Formato de copia no válido');
    }
    const fallbackName = `${getActiveProfile().name} (importado)`;
    const shared = {
      profileName: importedName || normalizeProfileName(fallbackName) || 'Plan importado',
      state: normalizeState(rawPlan),
    };
    pendingSharedPlan = shared;
    renderShareDialogImport(shared);
    if (!shareDialog.open) shareDialog.showModal();
  } catch {
    showToast('El archivo de copia de seguridad no es válido');
  }
}

exportProfileBtn.addEventListener('click', exportProfileBackup);
importProfileBtn.addEventListener('click', () => importProfileInput.click());
importProfileInput.addEventListener('change', () => {
  const file = importProfileInput.files?.[0];
  importProfileInput.value = '';
  handleImportBackupFile(file);
});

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
  } catch (error) {
    if (requestId !== sharedHashRequestId) return;
    clearShareHash();
    showToast(
      error instanceof SharePayloadTooLargeError
        ? error.message
        : 'El enlace del plan no es válido o está incompleto',
    );
  }
}

/* ---------- Interacciones de bloques ---------- */

function clampDragStartMinutes(minutes, duration) {
  const maxStart = Math.floor((23 * 60 + 59 - duration) / 15) * 15;
  return Math.max(0, Math.min(maxStart, minutes));
}

function startBlockDrag(event, block, blockEl) {
  const startX = event.clientX;
  const startY = event.clientY;
  const duration = durationMinutes(block);
  let active = false;
  let ghost = null;
  let target = null;

  const onMove = (moveEvent) => {
    if (
      !active &&
      Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 5
    ) {
      return;
    }
    if (!active) {
      active = true;
      blockEl.classList.add('is-dragging');
      document.body.classList.add('is-dragging-block');
      ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      document.body.appendChild(ghost);
    }
    moveEvent.preventDefault();

    const cols = [...calendar.querySelectorAll('.day-col')];
    if (cols.length === 0) return;
    let hoverCol = null;
    for (const col of cols) {
      const rect = col.getBoundingClientRect();
      if (moveEvent.clientX >= rect.left && moveEvent.clientX <= rect.right) {
        hoverCol = col;
        break;
      }
    }
    if (!hoverCol) {
      let best = Infinity;
      for (const col of cols) {
        const rect = col.getBoundingClientRect();
        const distance = Math.abs(moveEvent.clientX - (rect.left + rect.right) / 2);
        if (distance < best) {
          best = distance;
          hoverCol = col;
        }
      }
    }
    if (!hoverCol) return;

    const rect = hoverCol.getBoundingClientRect();
    const range = lastWeekRange || { startHour: 8, endHour: 21 };
    const totalMinutes = (range.endHour - range.startHour) * 60;
    const rawMinutes = ((moveEvent.clientY - rect.top) / rect.height) * totalMinutes;
    const snapped = Math.round(rawMinutes / 15) * 15;
    const startMinutes = Math.floor(
      clampDragStartMinutes(range.startHour * 60 + snapped, duration) / 15,
    ) * 15;
    const dateISO = hoverCol.dataset.date;
    const day = Number(hoverCol.dataset.day);
    target = {
      dateISO,
      day,
      start: fromMinutes(startMinutes),
      end: fromMinutes(startMinutes + duration),
    };

    cols.forEach((col) => col.classList.toggle('is-drop-target', col === hoverCol));
    ghost.textContent = `${dayById(day).short} ${parseLocalDate(dateISO).getDate()} · ${formatTimeRange(target.start, target.end)}`;
    ghost.style.left = `${moveEvent.clientX}px`;
    ghost.style.top = `${moveEvent.clientY}px`;
  };

  const cleanup = () => {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onCancel);
    blockEl.classList.remove('is-dragging');
    document.body.classList.remove('is-dragging-block');
    if (ghost) {
      ghost.remove();
      ghost = null;
    }
    calendar
      .querySelectorAll('.is-drop-target')
      .forEach((col) => col.classList.remove('is-drop-target'));
  };

  const onUp = () => {
    const wasActive = active;
    const finalTarget = target;
    cleanup();
    if (!wasActive || !finalTarget) return;
    suppressClickUntil = Date.now() + 600;
    const isDated = isDatedBlock(block);
    const changed =
      Number(block.day) !== finalTarget.day ||
      block.start !== finalTarget.start ||
      block.end !== finalTarget.end ||
      (isDated && block.date !== finalTarget.dateISO);
    if (!changed) return;
    const before = { ...block };
    block.day = finalTarget.day;
    block.start = finalTarget.start;
    block.end = finalTarget.end;
    if (isDated) block.date = finalTarget.dateISO;
    if (block.seriesId) block.seriesId = '';
    state.skippedPlanSessions = pruneSkippedPlanSessions(state.skippedPlanSessions, before, block);
    persist();
    renderLive();
    showToast('Bloque movido');
  };

  const onCancel = cleanup;
  document.addEventListener('pointermove', onMove, { passive: false });
  document.addEventListener('pointerup', onUp, { once: true });
  document.addEventListener('pointercancel', onCancel, { once: true });
}

function startBlockResize(event, block, blockEl) {
  const startY = event.clientY;
  const column = blockEl.closest('.day-col');
  if (!column) return;
  const rect = column.getBoundingClientRect();
  const range = lastWeekRange || { startHour: 8, endHour: 21 };
  const totalMinutes = (range.endHour - range.startHour) * 60;
  const startMinutes = toMinutes(block.start);
  const originalEnd = toMinutes(block.end);
  const maxEnd = Math.floor((23 * 60 + 59) / 15) * 15;
  const isStacked = Boolean(blockEl.closest('.block-stack'));
  let active = false;
  let ghost = null;
  let newEnd = originalEnd;

  const onMove = (moveEvent) => {
    if (!active && Math.abs(moveEvent.clientY - startY) < 3) return;
    if (!active) {
      active = true;
      blockResizeInProgress = true;
      blockEl.classList.add('is-dragging');
      document.body.classList.add('is-dragging-block');
      ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      document.body.appendChild(ghost);
    }
    moveEvent.preventDefault();
    if (isStacked) {
      // Stacked rows sit in content order, not on their time line; measure the
      // drag delta from the handle instead of the pointer's column position.
      const deltaMinutes = ((moveEvent.clientY - startY) / rect.height) * totalMinutes;
      const snappedDelta = Math.round(deltaMinutes / 15) * 15;
      newEnd = Math.max(
        startMinutes + 15,
        Math.min(maxEnd, originalEnd + snappedDelta),
      );
    } else {
      const rawMinutes = ((moveEvent.clientY - rect.top) / rect.height) * totalMinutes;
      const snapped = Math.round(rawMinutes / 15) * 15;
      newEnd = Math.max(
        startMinutes + 15,
        Math.min(maxEnd, range.startHour * 60 + snapped),
      );
    }
    const height = Math.max((newEnd - startMinutes) * (currentHourPx / 60), 22);
    blockEl.style.setProperty('--height', String(height));
    ghost.textContent = `${block.start} – ${fromMinutes(newEnd)}`;
    ghost.style.left = `${moveEvent.clientX}px`;
    ghost.style.top = `${moveEvent.clientY}px`;
  };

  const cleanup = () => {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onCancel);
    blockResizeInProgress = false;
    blockEl.classList.remove('is-dragging');
    document.body.classList.remove('is-dragging-block');
    if (ghost) {
      ghost.remove();
      ghost = null;
    }
  };

  const onUp = () => {
    const wasActive = active;
    cleanup();
    if (!wasActive) return;
    suppressClickUntil = Date.now() + 600;
    if (newEnd !== originalEnd && newEnd - startMinutes >= 15) {
      block.end = fromMinutes(newEnd);
      if (block.seriesId) block.seriesId = '';
      persist();
      renderLive();
      showToast('Duración actualizada');
    } else {
      renderLive();
    }
  };
  const onCancel = () => {
    cleanup();
    renderLive();
  };

  document.addEventListener('pointermove', onMove, { passive: false });
  document.addEventListener('pointerup', onUp, { once: true });
  document.addEventListener('pointercancel', onCancel, { once: true });
}

function openBlockActions(blockId) {
  const block = state.blocks.find((item) => item.id === blockId);
  if (!block) return;
  actionBlockId = blockId;
  renderBlockActions('main');
  if (!blockActionsDialog.open) blockActionsDialog.showModal();
}

function renderBlockActions(mode = 'main') {
  const block = state.blocks.find((item) => item.id === actionBlockId);
  if (!block) {
    if (blockActionsDialog.open) blockActionsDialog.close();
    return;
  }
  const title = escapeHtml(block.title);

  if (mode === 'move') {
    blockActionsContent.innerHTML = `
      <div class="action-sheet-head">
        <div>
          <p class="eyebrow">Mover bloque</p>
          <h2 id="blockActionsTitle">${title}</h2>
        </div>
        <button type="button" class="icon-btn" data-action-close aria-label="Cerrar acciones">
          <svg class="icon" aria-hidden="true"><use href="#i-x"></use></svg>
        </button>
      </div>
      <p class="action-sheet-label">Elige el día de destino</p>
      <div class="action-sheet-days">
        ${DAYS.map(
          (day) =>
            `<button type="button" class="action-sheet-day${day.id === Number(block.day) ? ' is-current' : ''}" data-move-day="${day.id}">${day.short}</button>`,
        ).join('')}
      </div>
      <button type="button" class="action-sheet-btn action-sheet-btn--cancel" data-block-action="back">Volver</button>`;
    return;
  }

  blockActionsContent.innerHTML = `
    <div class="action-sheet-head">
      <div>
        <p class="eyebrow">Acciones rápidas</p>
        <h2 id="blockActionsTitle">${title}</h2>
      </div>
      <button type="button" class="icon-btn" data-action-close aria-label="Cerrar acciones">
        <svg class="icon" aria-hidden="true"><use href="#i-x"></use></svg>
      </button>
    </div>
    <div class="action-sheet-actions">
      <button type="button" class="action-sheet-btn" data-block-action="edit">
        <span>Editar</span><small>Cambiar datos, días u horario</small>
      </button>
      <button type="button" class="action-sheet-btn" data-block-action="duplicate">
        <span>Duplicar</span><small>Crear una copia en el día siguiente</small>
      </button>
      <button type="button" class="action-sheet-btn" data-block-action="move">
        <span>Mover de día</span><small>Cambiar el bloque a otro día</small>
      </button>
      <button type="button" class="action-sheet-btn action-sheet-btn--danger" data-block-action="delete">
        <span>Eliminar</span><small>Borrar este bloque</small>
      </button>
      <button type="button" class="action-sheet-btn action-sheet-btn--cancel" data-block-action="cancel">Cancelar</button>
    </div>`;
}

function duplicateBlockToNextDay(block) {
  const copy = {
    ...block,
    id: createId(),
    title: `${block.title} (copia)`.slice(0, 80),
    seriesId: '',
  };
  if (isDatedBlock(block)) {
    const nextDate = addDaysDate(parseLocalDate(block.date), 1);
    copy.date = toLocalDateISO(nextDate);
    copy.day = weekdayFromISO(copy.date);
  } else {
    copy.day = (Number(block.day) % 7) + 1;
  }
  state.blocks.push(copy);
  persist();
  if (isDatedBlock(copy)) {
    // From Sunday the copy lands in the next week: show that week and say when.
    goToWeekOfDate(copy.date);
    showToast(
      `Bloque duplicado en ${dayById(copy.day).name.toLowerCase()} ${formatShortDate(copy.date)}`,
    );
    return;
  }
  mobileSelectedDay = copy.day;
  renderLive();
  showToast(`Bloque duplicado en ${dayById(copy.day).name}`);
}

function moveBlockToDay(block, dayNumber) {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 7) return;
  const before = { ...block };
  if (isDatedBlock(block)) block.date = dateOfWeekday(block.date, dayNumber);
  block.day = dayNumber;
  if (block.seriesId) block.seriesId = '';
  state.skippedPlanSessions = pruneSkippedPlanSessions(state.skippedPlanSessions, before, block);
  persist();
  mobileSelectedDay = dayNumber;
  renderLive();
  showToast(`Bloque movido a ${dayById(dayNumber).name}`);
}

/* ---------- Event listeners ---------- */

calendar.addEventListener('pointerdown', (event) => {
  if (event.button !== undefined && event.button !== 0) return;

  if (viewMode === 'week' && isMobileLayout()) {
    const mobileBlock = event.target.closest('.mobile-block');
    if (
      !mobileBlock ||
      mobileBlock.dataset.plan === 'true' ||
      mobileBlock.dataset.auto === 'true'
    ) {
      return;
    }
    const blockId = mobileBlock.dataset.blockId;
    const startX = event.clientX;
    const startY = event.clientY;
    let timer = null;
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (longPressTimer === timer) longPressTimer = null;
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', cancel);
      document.removeEventListener('pointercancel', cancel);
    };
    const cancel = () => cleanup();
    const onMove = (moveEvent) => {
      if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > 10) {
        cleanup();
      }
    };
    timer = window.setTimeout(() => {
      timer = null;
      longPressTimer = null;
      cleanup();
      suppressClickUntil = Date.now() + 900;
      if (navigator.vibrate) {
        try {
          navigator.vibrate(10);
        } catch {
          // Sin vibración disponible.
        }
      }
      openBlockActions(blockId);
    }, 550);
    longPressTimer = timer;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', cancel, { once: true });
    document.addEventListener('pointercancel', cancel, { once: true });
    return;
  }

  if (viewMode !== 'week' || isMobileLayout()) return;
  const blockEl = event.target.closest('.block');
  if (!blockEl || blockEl.dataset.auto === 'true' || blockEl.dataset.plan === 'true') {
    return;
  }
  const block = state.blocks.find((item) => item.id === blockEl.dataset.blockId);
  if (!block) return;
  if (event.target.closest('.block-resize-handle')) {
    startBlockResize(event, block, blockEl);
  } else {
    startBlockDrag(event, block, blockEl);
  }
});

calendar.addEventListener('contextmenu', (event) => {
  if (isMobileLayout() && event.target.closest('.mobile-block')) {
    event.preventDefault();
  }
});

calendar.addEventListener('click', (event) => {
  if (Date.now() < suppressClickUntil) {
    event.preventDefault();
    return;
  }
  if (event.target.closest('.block-resize-handle')) return;
  if (viewMode === 'twoMonths') {
    const examChip = event.target.closest('.month-event--exam, .months-summary-item--exam');
    if (examChip) {
      const exam = state.blocks.find((block) => block.id === examChip.dataset.examId);
      if (exam) openBlockDialog({ mode: 'edit', block: exam });
      return;
    }
    const planChip = event.target.closest('.month-event--plan, .months-summary-item--plan');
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
    if (mobileBlock.dataset.plan === 'true') {
      openPlanSuggestionDialog(mobileBlock.dataset.planKey);
      return;
    }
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
    if (block) {
      openBlockDialog({ mode: 'edit', block, occurrenceDate: mobileBlock.dataset.date });
    }
    return;
  }

  const blockEl = event.target.closest('.block');
  if (blockEl) {
    event.stopPropagation();
    if (blockEl.dataset.plan === 'true') {
      openPlanSuggestionDialog(blockEl.dataset.planKey);
      return;
    }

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
    if (block) openBlockDialog({ mode: 'edit', block, occurrenceDate: blockEl.dataset.date });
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

// Arrow/Home/End target of the WAI-ARIA tabs pattern, or -1 for other keys.
function tabIndexForKey(key, index, count) {
  if (key === 'ArrowRight') return (index + 1) % count;
  if (key === 'ArrowLeft') return (index - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return -1;
}

calendar.addEventListener('keydown', (event) => {
  const tab = event.target.closest('.mobile-day-tab');
  if (!tab) return;
  const tabs = [...calendar.querySelectorAll('.mobile-day-tab')];
  const next = tabIndexForKey(event.key, tabs.indexOf(tab), tabs.length);
  if (next === -1) return;
  event.preventDefault();
  mobileSelectedDay = weekdayFromISO(tabs[next].dataset.mobileDate);
  renderLive();
});

const viewTabs = [viewWeekBtn, viewMonthsBtn];
viewWeekBtn.parentElement.addEventListener('keydown', (event) => {
  const next = tabIndexForKey(event.key, viewTabs.indexOf(event.target), viewTabs.length);
  if (next === -1) return;
  event.preventDefault();
  setViewMode(next === 0 ? 'week' : 'twoMonths');
  viewTabs[next].focus();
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
  state.autoStudy.subject = autoSubject.value.trim().slice(0, 40);
  persist();
  renderAutoNote();
  scheduleLiveRender(160);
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
  const skipButton = event.target.closest('[data-plan-omit], [data-restore-plan-exam]');
  if (skipButton) {
    const examId = skipButton.closest('.plan-item').querySelector('[data-plan-exam-id]')
      .dataset.planExamId;
    if (skipButton.dataset.planOmit) omitPlanSession(skipButton.dataset.planOmit);
    else restorePlanSessions(examId);
    // The pressed button is gone after the re-render: focus the exam's
    // «Restaurar» (to undo an omission) or else its «Editar» button.
    const id = CSS.escape(examId);
    (
      planList.querySelector(`[data-restore-plan-exam="${id}"]`) ||
      planList.querySelector(`[data-plan-exam-id="${id}"]`)
    )?.focus();
    return;
  }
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

restoreAutoBtn.addEventListener('click', () => {
  state.skippedAutoDates = [];
  persist();
  renderLive();
  // The button hides itself: keep focus in its card, on the previous control,
  // or on the reserve switch while the reserve (and so that field) is off.
  (autoEnd.disabled ? autoEnabled : autoEnd).focus();
  showToast('Sugerencias restauradas');
});

planSessionContent.addEventListener('click', (event) => {
  if (event.target.closest('[data-plan-session-close]')) {
    planSessionDialog.close();
    return;
  }
  const button = event.target.closest('[data-plan-session-action]');
  if (!button || !pendingPlanSuggestion) return;
  const action = button.dataset.planSessionAction;
  const { key, examId } = pendingPlanSuggestion;
  if (action === 'omit') {
    // Close first: focus returns to the calendar, where renderLive keeps it.
    planSessionDialog.close();
    omitPlanSession(key);
    return;
  }
  if (action === 'edit') {
    planSessionDialog.close();
    const exam = state.blocks.find((block) => block.id === examId);
    if (exam) openBlockDialog({ mode: 'edit', block: exam });
    return;
  }
  if (action === 'cancel') {
    planSessionDialog.close();
  }
});

planSessionDialog.addEventListener('click', (event) => {
  if (event.target === planSessionDialog) planSessionDialog.close();
});

planSessionDialog.addEventListener('close', () => {
  pendingPlanSuggestion = null;
  planSessionContent.innerHTML = '';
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

emptyOnboarding.addEventListener('click', (event) => {
  const templateButton = event.target.closest('[data-template]');
  if (templateButton) {
    applyTemplate(templateButton.dataset.template);
    return;
  }
  if (event.target.closest('#emptyAddBtn')) addBtn.click();
});

guideBtn.addEventListener('click', () => {
  if (!guideDialog.open) guideDialog.showModal();
});
closeGuideDialogBtn.addEventListener('click', () => guideDialog.close());
guideDialog.addEventListener('click', (event) => {
  if (event.target === guideDialog) guideDialog.close();
});

themeToggleBtn.addEventListener('click', () => {
  const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  saveStoredTheme(next);
  applyTheme(next);
});

window
  .matchMedia('(prefers-color-scheme: dark)')
  .addEventListener('change', () => {
    if (!getStoredTheme()) applyTheme('');
  });

for (const displayModeQuery of [
  '(display-mode: standalone)',
  '(display-mode: minimal-ui)',
  '(display-mode: fullscreen)',
]) {
  const query = window.matchMedia(displayModeQuery);
  if (typeof query.addEventListener === 'function') {
    query.addEventListener('change', () => {
      updateInstallUi();
      syncStandaloneUi();
    });
  }
}

notificationBtn.addEventListener('click', async () => {
  if (!notificationsSupported()) {
    showToast('Este navegador no permite avisos locales');
    return;
  }
  if (Notification.permission === 'granted') {
    showToast('Los avisos ya están activados');
    return;
  }
  if (Notification.permission === 'denied') {
    showToast('Los avisos están bloqueados en los ajustes del navegador');
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    updateNotificationUi();
    if (permission === 'granted') {
      showToast('Avisos activados');
      scheduleReminders();
    } else {
      showToast('Avisos no activados');
    }
  } catch {
    showToast('No se pudieron activar los avisos');
  }
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) queueReminderRefresh(50);
});
window.setInterval(() => {
  if (!document.hidden) queueReminderRefresh(0);
}, 6 * 60 * 60 * 1000);

resetBtn.addEventListener('click', () => {
  const profile = getActiveProfile();
  const confirmed = window.confirm(
    `¿Quieres restablecer el plan de ejemplo del perfil «${profile?.name || ''}»? Se borrarán los bloques y ajustes guardados de este perfil.`,
  );
  if (!confirmed) return;
  state = normalizeState(clone(DEFAULT_STATE));
  resetPlannerViewToToday();
  resetFilters();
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

applySeriesCheckbox.addEventListener('change', () => {
  if (!editingBlockOriginal) return;
  if (applySeriesCheckbox.checked && editingSeriesInfo) {
    setSelectedFormDays(editingSeriesInfo.days);
  } else {
    setSelectedFormDays([editingBlockOriginal.day]);
  }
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

// Scrolls the block dialog so the focused field and its validation notice are
// visible between the dialog top and the sticky actions.
function keepClearOfActions(element, companion = null) {
  const rects = [element, companion]
    .filter(Boolean)
    .map((item) => item.getBoundingClientRect());
  if (!rects.length) return;
  const top = Math.min(...rects.map((rect) => rect.top));
  const bottom = Math.max(...rects.map((rect) => rect.bottom));
  const margin = 8;
  const visibleTop = Math.max(blockDialog.getBoundingClientRect().top, 0) + margin;
  const dialogRect = blockDialog.getBoundingClientRect();
  const visibleBottom = modalActions.getBoundingClientRect().top - margin;
  let delta = 0;
  if (bottom > visibleBottom) delta += bottom - visibleBottom;
  if (top - delta < visibleTop) delta -= visibleTop - (top - delta);
  if (delta !== 0) {
    // CSS zoom scales getBoundingClientRect but not scrollTop units.
    const scale = blockDialog.offsetHeight ? dialogRect.height / blockDialog.offsetHeight : 1;
    blockDialog.scrollTop += delta / (scale || 1);
  }
}

blockForm.addEventListener('focusin', (event) => {
  if (!event.target.closest('.modal-actions')) keepClearOfActions(event.target);
});

// planButton: the exam card's "Generar/Regenerar plan" button. It saves the
// form like "Guardar" and turns the exam's study plan on afresh.
function saveBlockForm({ planButton = false } = {}) {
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
  const applyToSeries = Boolean(
    wasEditing &&
      applySeriesCheckbox.checked &&
      editingSeriesInfo &&
      type !== 'examen',
  );
  const originalDay = originalBlock ? Number(originalBlock.day) : null;

  let primaryDay = selectedDays[0];
  let extraDays = selectedDays.slice(1);

  if (
    !applyToSeries &&
    originalBlock &&
    type !== 'examen' &&
    selectedDays.includes(originalDay)
  ) {
    primaryDay = originalDay;
    extraDays = selectedDays.filter((day) => day !== primaryDay);
  }

  // "Solo esta semana" stores each day's date in the referenced week, so the
  // block only shows there; "Todas las semanas" keeps date '' (weekly routine).
  const dateForDay = (day) => {
    if (type === 'examen') return fDate.value;
    return fRepeatOnce.checked ? dateOfWeekday(repeatWeekDateISO, day) : '';
  };

  let targetSeriesId = '';
  if (type !== 'examen') {
    if (applyToSeries) {
      targetSeriesId = editingSeriesInfo.seriesId;
    } else if (!wasEditing) {
      targetSeriesId = selectedDays.length > 1 ? createSeriesId() : '';
    } else {
      const oldSeriesId = originalBlock?.seriesId || '';
      const oldGroupSize = oldSeriesId ? getSeriesBlocks(oldSeriesId).length : 0;
      if (selectedDays.length > 1) targetSeriesId = createSeriesId();
      else if (oldSeriesId && oldGroupSize > 1) targetSeriesId = '';
      else targetSeriesId = oldSeriesId;
    }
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
    date: dateForDay(primaryDay),
    studyHours: type === 'examen' ? fStudyHours.value : '',
    seriesId: targetSeriesId,
    reminderMinutes: fReminder.value,
    studyWindowStart: type === 'examen' ? fStudyWindowStart.value : '',
    studyWindowEnd: type === 'examen' ? fStudyWindowEnd.value : '',
    maxDailyMinutes: type === 'examen' ? fMaxDaily.value : '',
    // Saved exams keep their setting (their switch is hidden).
    studyPlan:
      planButton ||
      (originalBlock?.type === 'examen' ? originalBlock.studyPlan : fStudyPlan.checked),
  });

  if (!result.ok) {
    showFormError(result.error, result.field);
    return;
  }

  const savedBlock = result.block;
  const regenerating = planButton && originalBlock.studyPlan !== false;
  if (regenerating) {
    const skipped = findExamPlan(editingId)?.skippedSessionCount || 0;
    let restoreNote = '';
    if (skipped === 1) restoreNote = ' y se restaurará 1 sesión omitida';
    else if (skipped > 1) restoreNote = ` y se restaurarán ${skipped} sesiones omitidas`;
    const confirmed = window.confirm(
      `¿Regenerar el plan de estudio de «${savedBlock.title}»? Las sesiones sugeridas se recalcularán con los datos del formulario${restoreNote}.`,
    );
    if (!confirmed) return;
  }
  // The plan button drops all the exam's omitted sessions so the new plan is complete.
  state.skippedPlanSessions = pruneSkippedPlanSessions(
    state.skippedPlanSessions,
    originalBlock,
    planButton ? null : savedBlock,
  );

  if (applyToSeries) {
    const seriesId = editingSeriesInfo.seriesId;
    const group = getSeriesBlocks(seriesId);
    const existingByDay = new Map();
    for (const groupBlock of group) {
      const day = Number(groupBlock.day);
      if (!existingByDay.has(day)) existingByDay.set(day, groupBlock);
    }
    const selectedSet = new Set(selectedDays);
    state.blocks = state.blocks.filter(
      (block) =>
        !(block.seriesId === seriesId && !selectedSet.has(Number(block.day))),
    );
    for (const day of selectedDays) {
      const existing = existingByDay.get(day);
      const updatedData = { ...savedBlock, day, date: dateForDay(day), seriesId };
      if (existing) {
        const index = state.blocks.findIndex((block) => block.id === existing.id);
        if (index !== -1) {
          state.blocks[index] = { id: existing.id, ...updatedData };
        }
      } else {
        state.blocks.push({ id: createId(), ...updatedData });
      }
    }
  } else if (wasEditing) {
    const index = state.blocks.findIndex((block) => block.id === editingId);
    if (index !== -1) {
      state.blocks[index] = { id: editingId, ...savedBlock };
    }
    for (const day of extraDays) {
      state.blocks.push({ id: createId(), ...savedBlock, day, date: dateForDay(day) });
    }
  } else {
    state.blocks.push({ id: createId(), ...savedBlock });
    for (const day of extraDays) {
      state.blocks.push({ id: createId(), ...savedBlock, day, date: dateForDay(day) });
    }
  }

  if (savedBlock.reminderMinutes !== null) {
    maybeRequestNotificationPermission();
  }

  persist();

  if (savedBlock.type === 'examen' && isValidDateISO(savedBlock.date)) {
    const examDate = parseLocalDate(savedBlock.date);
    mobileSelectedDay = weekdayFromISO(savedBlock.date);
    if (viewMode === 'week') weekStart = startOfWeekDate(examDate);
    else twoMonthStart = startOfMonthDate(examDate);
  }

  if (planButton) {
    // The card stays open (focus on the button) and reports the new plan in
    // its status region (a toast would sit behind the modal card); the page
    // behind renders on close, so focus can return to the card's opener.
    pageStale = true;
    renderExamPlanField(
      { id: editingId },
      regenerating ? 'Plan de estudio regenerado' : 'Plan de estudio generado',
    );
    // The longer status must stay readable above the sticky actions.
    keepClearOfActions(examPlanStatus.closest('.exam-plan'));
    return;
  }
  closeBlockDialog();
  renderLive();

  let toastMessage;
  if (savedBlock.type === 'examen') {
    toastMessage = wasEditing ? 'Examen actualizado' : 'Examen añadido';
  } else if (applyToSeries) {
    toastMessage = `Evento actualizado en ${selectedDays.length} ${
      selectedDays.length === 1 ? 'día' : 'días'
    }`;
  } else if (selectedDays.length > 1) {
    toastMessage = wasEditing
      ? `Bloque guardado en ${selectedDays.length} días`
      : `Bloque añadido a ${selectedDays.length} días`;
  } else {
    toastMessage = wasEditing ? 'Bloque actualizado' : 'Bloque añadido';
  }
  showToast(toastMessage);
}

blockForm.addEventListener('submit', (event) => {
  event.preventDefault();
  saveBlockForm();
});

examPlanBtn.addEventListener('click', () => saveBlockForm({ planButton: true }));

// Enter toggles the switch like Space instead of submitting the form.
fStudyPlan.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  fStudyPlan.click();
});

// Enter picks the focused option like Space instead of submitting the form.
for (const group of [typeOptions, repeatField]) {
  group.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.target.type !== 'radio') return;
    event.preventDefault();
    event.target.click();
  });
}

deleteBlockBtn.addEventListener('click', () => {
  if (!editingId && pendingAutoSuggestion) {
    const dateISO = pendingAutoSuggestion.date;
    if (isValidDateISO(dateISO)) {
      state.skippedAutoDates = [
        ...new Set([...(state.skippedAutoDates || []), dateISO]),
      ].sort();
      persist();
      closeBlockDialog();
      renderLive();
      showToast('Sugerencia eliminada');
    }
    return;
  }
  if (!editingId) return;
  if (applySeriesCheckbox.checked && editingSeriesInfo) {
    const seriesId = editingSeriesInfo.seriesId;
    const count = getSeriesBlocks(seriesId).length;
    state.blocks = state.blocks.filter((block) => block.seriesId !== seriesId);
    persist();
    closeBlockDialog();
    renderLive();
    showToast(`Evento eliminado (${count} ${count === 1 ? 'día' : 'días'})`);
    return;
  }
  state.skippedPlanSessions = pruneSkippedPlanSessions(
    state.skippedPlanSessions,
    state.blocks.find((block) => block.id === editingId),
  );
  state.blocks = state.blocks.filter((block) => block.id !== editingId);
  persist();
  closeBlockDialog();
  renderLive();
  showToast('Bloque eliminado');
});

closeDialogBtn.addEventListener('click', closeBlockDialog);
cancelBtn.addEventListener('click', closeBlockDialog);

blockActionsContent.addEventListener('click', (event) => {
  if (event.target.closest('[data-action-close]')) {
    blockActionsDialog.close();
    return;
  }
  const moveDayButton = event.target.closest('[data-move-day]');
  if (moveDayButton) {
    const block = state.blocks.find((item) => item.id === actionBlockId);
    if (block) moveBlockToDay(block, Number(moveDayButton.dataset.moveDay));
    blockActionsDialog.close();
    return;
  }
  const actionButton = event.target.closest('[data-block-action]');
  if (!actionButton) return;
  const action = actionButton.dataset.blockAction;
  const block = state.blocks.find((item) => item.id === actionBlockId);
  if (!block) {
    blockActionsDialog.close();
    return;
  }
  if (action === 'edit') {
    blockActionsDialog.close();
    openBlockDialog({ mode: 'edit', block });
    return;
  }
  if (action === 'duplicate') {
    duplicateBlockToNextDay(block);
    blockActionsDialog.close();
    return;
  }
  if (action === 'move') {
    renderBlockActions('move');
    return;
  }
  if (action === 'back') {
    renderBlockActions('main');
    return;
  }
  if (action === 'cancel') {
    blockActionsDialog.close();
    return;
  }
  if (action === 'delete') {
    blockActionsDialog.close();
    const confirmed = window.confirm(`¿Eliminar el bloque «${block.title}»?`);
    if (!confirmed) return;
    state.skippedPlanSessions = pruneSkippedPlanSessions(state.skippedPlanSessions, block);
    state.blocks = state.blocks.filter((item) => item.id !== block.id);
    persist();
    renderLive();
    showToast('Bloque eliminado');
  }
});

blockActionsDialog.addEventListener('click', (event) => {
  if (event.target === blockActionsDialog) blockActionsDialog.close();
});

blockActionsDialog.addEventListener('close', () => {
  actionBlockId = null;
  blockActionsContent.innerHTML = '';
});

blockDialog.addEventListener('close', () => {
  // The close event is queued: skip it if the dialog was already reopened.
  if (blockDialog.open) return;
  if (pageStale) renderLive();
  editingId = null;
  editingSeriesInfo = null;
  editingBlockOriginal = null;
  pendingAutoSuggestion = null;
  applySeriesCheckbox.checked = false;
  seriesOptions.hidden = true;
  deleteBlockBtnLabel.textContent = 'Eliminar';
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

searchInput.addEventListener('input', () => {
  activeFilterText = searchInput.value.trim();
  updateFilterUi();
  if (filterRenderTimer) clearTimeout(filterRenderTimer);
  filterRenderTimer = window.setTimeout(() => {
    filterRenderTimer = null;
    renderLive();
  }, 150);
});

filterTypeSelect.addEventListener('change', () => {
  activeFilterType = filterTypeSelect.value;
  updateFilterUi();
  renderLive();
});

filterSubjectSelect.addEventListener('change', () => {
  activeFilterSubject = filterSubjectSelect.value;
  updateFilterUi();
  renderLive();
});

clearFiltersBtn.addEventListener('click', () => {
  resetFilters();
  renderLive();
  if (isMobileLayout()) {
    $('.filters-summary')?.focus();
  } else if (searchInput) {
    searchInput.focus();
  }
});

subjectsBtn.addEventListener('click', () => {
  renderSubjectsDialog();
  if (!subjectsDialog.open) subjectsDialog.showModal();
});

closeSubjectsDialogBtn.addEventListener('click', () => subjectsDialog.close());
subjectsDialog.addEventListener('click', (event) => {
  if (event.target === subjectsDialog) subjectsDialog.close();
});
subjectsDialog.addEventListener('close', () => {
  subjectsList.innerHTML = '';
});

subjectsList.addEventListener('change', (event) => {
  const colorInput = event.target.closest('[data-subject-color]');
  if (colorInput) {
    const subject = colorInput.dataset.subjectColor;
    const existing = getSubjectStyle(subject);
    setSubjectStyle(subject, {
      color: colorInput.value,
      tag: existing?.tag || '',
    });
    return;
  }
  const tagInput = event.target.closest('[data-subject-tag]');
  if (tagInput) {
    const subject = tagInput.dataset.subjectTag;
    const existing = getSubjectStyle(subject);
    setSubjectStyle(subject, {
      color: existing?.color || '',
      tag: tagInput.value,
    });
  }
});

subjectsList.addEventListener('click', (event) => {
  const resetButton = event.target.closest('[data-subject-reset]');
  if (!resetButton || resetButton.disabled) return;
  const subject = resetButton.dataset.subjectReset;
  if (state.subjectStyles) delete state.subjectStyles[subject];
  persist();
  renderSubjectsDialog();
  renderLive();
  showToast('Estilo de materia eliminado');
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

const mobileLayoutQuery = window.matchMedia('(max-width: 920px)');
if (typeof mobileLayoutQuery.addEventListener === 'function') {
  mobileLayoutQuery.addEventListener('change', () => {
    syncResponsiveChrome();
    renderLive();
  });
}
// Rotating or resizing a phone can add or remove the two-month overflow.
if (typeof ResizeObserver === 'function') {
  new ResizeObserver(syncMonthsScrollHint).observe(calendarScroll);
}

/* ---------- PWA install ---------- */

function isStandaloneMode() {
  return (
    ['standalone', 'minimal-ui', 'fullscreen'].some((mode) =>
      window.matchMedia(`(display-mode: ${mode})`).matches,
    ) ||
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

function syncStandaloneUi() {
  const standalone = isStandaloneMode();
  document.documentElement.classList.toggle('is-standalone', standalone);
  if (downloadSection) downloadSection.hidden = standalone;
  if (footerInstallLink) footerInstallLink.hidden = standalone;
}

function updateInstallUi() {
  installIosBtn.setAttribute('aria-controls', 'iosSteps');
  installAndroidBtn.setAttribute('aria-controls', 'androidSteps');
  syncStandaloneUi();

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

applyTheme(getStoredTheme());
syncResponsiveChrome();
initializeProfiles();
renderProfileUi();
renderAutoControls();
renderLive();
updateInstallUi();
updateNotificationUi();
queueReminderRefresh(0);
handleSharedHash();
