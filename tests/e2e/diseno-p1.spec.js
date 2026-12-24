import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contrastRatio } from '../../logic.js';
import { freshPage } from './helpers.js';

const AXE_VIEWPORTS = [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

function hueDistance(a, b) {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

function hexHue(hex) {
  const value = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return 0;
  let hue;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  hue *= 60;
  return hue < 0 ? hue + 360 : hue;
}

async function axeViolations(page) {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    targets: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
  }));
}

async function createEmptyProfile(page) {
  await page.locator('#profileMenuBtn').click();
  await page.waitForSelector('#profileDialog[open]');
  await page.locator('#newProfileName').fill('Vacío');
  await page.locator('#createProfileBtn').click();
  await page.waitForSelector('#profileDialog', { state: 'hidden' });
}

// Seeds five styled subjects plus a dated exam so both themes and the
// two-month view render every semantic colour family.
async function seedFiveSubjectStyles(page) {
  await page.evaluate(() => {
    const active = localStorage.getItem('plan-estudio-active-profile-v1');
    const key = `plan-estudio-data-v1:${active}`;
    const data = JSON.parse(localStorage.getItem(key));
    const subjects = [
      ['Cálculo', '#ff0000', 'Ex'],
      ['Historia', '#0057ff', 'Hi'],
      ['Química', '#ffaa00', 'Qu'],
      ['Biología', '#00c853', 'Bi'],
      ['Filosofía', '#8e44ad', 'Fi'],
    ];
    data.subjectStyles = data.subjectStyles || {};
    subjects.forEach(([subject, color, tag], index) => {
      data.subjectStyles[subject] = { color, tag };
      data.blocks.push({
        id: `p1-subject-${index}`,
        title: `Bloque de ${subject}`,
        type: ['clase', 'estudio', 'actividad', 'clase', 'estudio'][index],
        subject,
        day: (index % 5) + 1,
        start: `${String(10 + index).padStart(2, '0')}:00`,
        end: `${String(11 + index).padStart(2, '0')}:00`,
        location: 'Aula',
        notes: '',
        date: '',
        studyHours: null,
        seriesId: '',
        reminderMinutes: null,
        studyWindowStart: '',
        studyWindowEnd: '',
        maxDailyMinutes: null,
      });
    });
    data.blocks.push({
      id: 'p1-exam-filosofia',
      title: 'Examen de Filosofía',
      type: 'examen',
      subject: 'Filosofía',
      day: 4,
      start: '09:00',
      end: '10:00',
      location: 'Aula',
      notes: '',
      date: '2026-12-31',
      studyHours: 2,
      seriesId: '',
      reminderMinutes: null,
      studyWindowStart: '09:00',
      studyWindowEnd: '20:00',
      maxDailyMinutes: 120,
    });
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload({ waitUntil: 'networkidle' });
}

// Three contiguous blocks on Monday plus a 90-minute block followed by a
// 30-minute one on Tuesday, long enough to wrap at 100 % and 200 % text size.
async function seedContiguousBlocks(page) {
  await page.evaluate(() => {
    const active = localStorage.getItem('plan-estudio-active-profile-v1');
    const key = `plan-estudio-data-v1:${active}`;
    const data = JSON.parse(localStorage.getItem(key));
    const mk = (id, title, type, day, start, end, subject, location) => ({
      id,
      title,
      type,
      subject,
      day,
      start,
      end,
      location,
      notes: '',
      date: '',
      studyHours: null,
      seriesId: '',
      reminderMinutes: null,
      studyWindowStart: '',
      studyWindowEnd: '',
      maxDailyMinutes: null,
      ...(type === 'examen' ? { studyPlan: false } : {}),
    });
    data.autoStudy.enabled = false;
    data.blocks = [
      mk('r1', 'Clase particular', 'clase', 1, '09:00', '10:00', 'Matemáticas', 'Aula 2B'),
      mk('r2', 'Física', 'clase', 1, '10:00', '11:00', 'Física', 'Laboratorio'),
      mk('r3', 'Historia', 'estudio', 1, '11:00', '12:00', 'Historia', 'Biblioteca'),
      mk('r4', 'Clase particular', 'clase', 2, '09:00', '10:30', 'Matemáticas', 'Aula 2B'),
      mk('r5', 'Examen corto', 'examen', 2, '10:30', '11:00', 'Física', ''),
    ];
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload({ waitUntil: 'networkidle' });
}

// Rich QA seed: five consecutive subject blocks on Tuesday plus routine,
// auto-study and a future exam plan, so several blocks share the same day.
async function seedDenseSubjectWeek(page) {
  await page.evaluate(() => {
    const active = localStorage.getItem('plan-estudio-active-profile-v1');
    const key = `plan-estudio-data-v1:${active}`;
    const data = JSON.parse(localStorage.getItem(key));
    const subjects = [
      ['Cálculo', '#ff0000', 'Ex'],
      ['Historia', '#0057ff', 'Hi'],
      ['Química', '#ffaa00', 'Qu'],
      ['Biología', '#00c853', 'Bi'],
      ['Filosofía', '#8e44ad', 'Fi'],
    ];
    const base = (overrides = {}) => ({
      id: `dense-${Math.random().toString(36).slice(2, 8)}`,
      title: 'Bloque',
      type: 'estudio',
      subject: '',
      day: 2,
      start: '09:00',
      end: '10:00',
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
    });
    data.blocks = [];
    data.subjectStyles = data.subjectStyles || {};
    const types = ['clase', 'estudio', 'actividad', 'clase', 'estudio'];
    subjects.forEach(([subject, color, tag], index) => {
      data.subjectStyles[subject] = { color, tag };
      data.blocks.push(
        base({
          id: `dense-${index}`,
          title: `${subject} (${types[index]})`,
          type: types[index],
          subject,
          day: 2,
          start: `${String(8 + index).padStart(2, '0')}:00`,
          end: `${String(9 + index).padStart(2, '0')}:00`,
          location: 'Aula',
        }),
      );
    });
    data.blocks.push(
      base({ id: 'dense-clase', title: 'Clase tipo', type: 'clase', day: 2, start: '13:00', end: '13:45', location: 'A1', reminderMinutes: 15 }),
      base({ id: 'dense-examen', title: 'Examen tipo', type: 'examen', day: 2, start: '14:00', end: '15:00', date: '2026-12-22' }),
      base({ id: 'dense-plan-exam', title: 'Examen futuro', type: 'examen', day: 4, start: '09:00', end: '10:00', date: '2026-12-30', studyHours: 2, studyWindowStart: '09:00', studyWindowEnd: '18:00', maxDailyMinutes: 60 }),
      base({ id: 'dense-actividad', title: 'Actividad tipo', type: 'actividad', day: 2, start: '15:00', end: '15:45' }),
      base({ id: 'dense-estudio', title: 'Estudio tipo', type: 'estudio', day: 2, start: '16:00', end: '16:45' }),
    );
    data.autoStudy = {
      enabled: true,
      subject: 'Física',
      days: [1, 2, 3, 4, 5, 6, 7],
      start: '17:00',
      end: '19:00',
    };
    data.skippedAutoDates = [];
    data.skippedPlanSessions = [];
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload({ waitUntil: 'networkidle' });
}

test('P1-1 móvil: primer bloque u onboarding completos y 320 con tira y día visibles', async ({ page }) => {
  for (const viewport of [{ width: 360, height: 740 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await freshPage(page);
    const label = `${viewport.width}×${viewport.height}`;

    const layout = await page.evaluate(() => {
      const box = (selector) => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
      };
      return {
        title: box('#plannerTitle'),
        toolbar: box('.planner-toolbar'),
        strip: box('.mobile-day-strip'),
        panel: box('.mobile-day-panel'),
        stats: box('#weekStats'),
        filters: box('.filters-wrap'),
        types: box('.types-help'),
        block: box('.mobile-block'),
        filtersOpen: document.querySelector('#filtersDetails').open,
        typesOpen: document.querySelector('#typesHelp').open,
        statsLine: document.querySelector('.stats-line')?.textContent.trim() || '',
        statChipDisplay: getComputedStyle(document.querySelector('.stat-chip')).display,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });

    expect(layout.overflow, `${label}: scroll horizontal`).toBeLessThanOrEqual(0);
    expect(layout.filtersOpen, `${label}: filtros plegados`).toBe(false);
    expect(layout.typesOpen, `${label}: tipos plegados`).toBe(false);
    expect(layout.block, `${label}: primer bloque`).not.toBeNull();
    expect(layout.block.top, `${label}: primer bloque arriba`).toBeGreaterThanOrEqual(0);
    expect(layout.block.top, `${label}: primer bloque en el pliegue`).toBeLessThanOrEqual(520);
    expect(layout.block.bottom, `${label}: primer bloque completo`).toBeLessThanOrEqual(viewport.height);
    expect(layout.title.bottom).toBeLessThan(layout.toolbar.top);
    expect(layout.toolbar.bottom).toBeLessThanOrEqual(layout.strip.top);
    expect(layout.panel.bottom).toBeLessThanOrEqual(layout.stats.top);
    expect(layout.stats.bottom).toBeLessThanOrEqual(layout.filters.top);
    expect(layout.filters.bottom).toBeLessThanOrEqual(layout.types.top);
    expect(layout.statsLine).toMatch(/\d+ bloques? · /);
    expect(layout.statChipDisplay).toBe('none');
    await expect(page.locator('.filters-summary')).toBeVisible();
    await expect(page.locator('.types-help-summary')).toBeVisible();
    await expect(page.locator('.mobile-day-strip')).toBeVisible();
  }

  // 320×568: the day strip and the selected day title fit in the first viewport.
  await page.setViewportSize({ width: 320, height: 568 });
  await freshPage(page);
  const small = await page.evaluate(() => {
    const strip = document.querySelector('.mobile-day-strip').getBoundingClientRect();
    const title = document.querySelector('.mobile-day-title').getBoundingClientRect();
    return {
      stripTop: strip.top,
      stripBottom: strip.bottom,
      titleTop: title.top,
      titleBottom: title.bottom,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  expect(small.overflow).toBeLessThanOrEqual(0);
  expect(small.stripTop).toBeLessThan(small.titleTop);
  expect(small.stripBottom).toBeLessThanOrEqual(568);
  expect(small.titleBottom).toBeLessThanOrEqual(568);

  // Empty profile: onboarding and its primary action in the first viewport, no zero counters or grid.
  for (const viewport of [{ width: 360, height: 740 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await freshPage(page);
    await createEmptyProfile(page);
    const empty = await page.evaluate(() => {
      const box = (selector) => {
        const el = document.querySelector(selector);
        const rect = el.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom };
      };
      const display = (selector) => getComputedStyle(document.querySelector(selector)).display;
      return {
        onboarding: box('#emptyOnboarding'),
        add: box('#emptyAddBtn'),
        template: box('.template-btn'),
        stats: display('#weekStats'),
        legend: display('.legend'),
        calendar: display('.calendar-scroll'),
        toolbar: display('.planner-toolbar'),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    const label = `vacío ${viewport.width}×${viewport.height}`;
    expect(empty.overflow, label).toBeLessThanOrEqual(0);
    expect(empty.onboarding.top, label).toBeGreaterThanOrEqual(0);
    expect(empty.onboarding.bottom, label).toBeLessThanOrEqual(viewport.height);
    expect(empty.add.bottom, label).toBeLessThanOrEqual(viewport.height);
    expect(empty.template.bottom, label).toBeLessThanOrEqual(viewport.height);
    expect(empty.stats, label).toBe('none');
    expect(empty.legend, label).toBe('none');
    expect(empty.calendar, label).toBe('none');
    expect(empty.toolbar, label).toBe('none');
    await expect(page.locator('#emptyOnboarding')).toBeVisible();
    await expect(page.locator('#emptyAddBtn')).toBeVisible();
  }

  // Empty desktop also starts with the onboarding, without zero chips or an empty grid.
  await page.setViewportSize({ width: 1280, height: 800 });
  await freshPage(page);
  await createEmptyProfile(page);
  await expect(page.locator('#emptyOnboarding')).toBeVisible();
  await expect(page.locator('#emptyAddBtn')).toBeVisible();
  const desktopEmpty = await page.evaluate(() => ({
    stats: getComputedStyle(document.querySelector('#weekStats')).display,
    legend: getComputedStyle(document.querySelector('.legend')).display,
    calendar: getComputedStyle(document.querySelector('.calendar-scroll')).display,
  }));
  expect(desktopEmpty).toEqual({ stats: 'none', legend: 'none', calendar: 'none' });
});

test('P1-1 filtros y «Tipos y ayuda» plegables con teclado, contador y foco visible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);

  const filters = page.locator('#filtersDetails');
  const types = page.locator('#typesHelp');
  await expect(filters).not.toHaveAttribute('open', '');
  await expect(types).not.toHaveAttribute('open', '');

  // Filters: Enter opens, Tab lands on the first field, typing updates count + clear.
  await page.locator('.filters-summary').focus();
  await page.keyboard.press('Enter');
  await expect(filters).toHaveAttribute('open', '');
  await page.keyboard.press('Tab');
  await expect(page.locator('#searchInput')).toBeFocused();
  await page.keyboard.type('Historia');
  await expect(page.locator('#filterCount')).toBeVisible();
  await expect(page.locator('#filterCount')).toHaveText('1 activo');
  await expect(page.locator('#clearFiltersBtn')).toBeVisible();

  // Clear is reachable while the disclosure is open, resets and returns focus to the summary.
  await page.locator('#clearFiltersBtn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#searchInput')).toHaveValue('');
  await expect(page.locator('#filterCount')).toBeHidden();
  await expect(page.locator('#clearFiltersBtn')).toBeHidden();
  await expect(page.locator('.filters-summary')).toBeFocused();
  await page.locator('.filters-summary').focus();
  await page.keyboard.press('Space');
  await expect(filters).not.toHaveAttribute('open', '');

  // «Tipos y ayuda»: Enter opens legend + help, Space closes; no horizontal overflow while open.
  await page.locator('.types-help-summary').focus();
  await page.keyboard.press('Enter');
  await expect(types).toHaveAttribute('open', '');
  await expect(page.locator('.types-help .legend')).toBeVisible();
  await expect(page.locator('.types-help .planner-hint')).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  await page.keyboard.press('Space');
  await expect(types).not.toHaveAttribute('open', '');

  // The active filter shows its counter and keeps «Limpiar» available while collapsed.
  await page.locator('.filters-summary').click();
  await page.locator('#filterType').selectOption('examen');
  await expect(page.locator('#filterCount')).toHaveText('1 activo');
  await page.locator('.filters-summary').click();
  await expect(filters).not.toHaveAttribute('open', '');
  await expect(page.locator('#clearFiltersBtn')).toBeVisible();
  await page.locator('#clearFiltersBtn').click();
  await expect(page.locator('#filterCount')).toBeHidden();
  await expect(page.locator('.filters-summary')).toBeFocused();

  // Resizing to desktop restores the header legend, visible filter bar and visible hint.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('.planner-head .legend')).toBeVisible();
  await expect(page.locator('.planner-card > .planner-hint')).toBeVisible();
  await expect(page.locator('#filtersDetails')).toHaveAttribute('open', '');
  await expect(page.locator('#searchInput')).toBeVisible();
  await expect(page.locator('.types-help')).toBeHidden();
  // And back to mobile folds them again.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#filtersDetails')).not.toHaveAttribute('open', '');
  await expect(page.locator('.types-help .legend')).toBeAttached();
  await expect(page.locator('.planner-head .legend')).toHaveCount(0);
});

test('P1-1 móvil: DOM, lectura y Tab siguen toolbar → calendario → resumen → filtros → ayuda', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);

  // DOM order matches visual order for the planner landmarks.
  const landmarks = await page.evaluate(() => {
    const selectors = [
      '#plannerTitle',
      '.planner-toolbar',
      '.calendar-scroll',
      '#weekStats',
      '.filters-wrap',
      '.types-help',
    ];
    const elements = selectors.map((selector) => document.querySelector(selector));
    return elements.map((element, index) => ({
      selector: selectors[index],
      top: element.getBoundingClientRect().top,
      bottom: element.getBoundingClientRect().bottom,
      beforeNext:
        index === elements.length - 1
          ? true
          : Boolean(
              element.compareDocumentPosition(elements[index + 1]) &
                Node.DOCUMENT_POSITION_FOLLOWING,
            ),
    }));
  });
  for (let index = 0; index < landmarks.length; index += 1) {
    expect(landmarks[index].beforeNext, `${landmarks[index].selector} en DOM`).toBe(true);
    if (index > 0) {
      expect(
        landmarks[index - 1].bottom,
        `${landmarks[index - 1].selector} antes visualmente que ${landmarks[index].selector}`,
      ).toBeLessThanOrEqual(landmarks[index].top + 0.5);
    }
  }

  // Tabbing from the toolbar enters the calendar/day first, reaches filters after
  // it and only then «Tipos y ayuda»; it never jumps down and back up.
  await page.locator('#todayBtn').focus();
  const sequence = [];
  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press('Tab');
    const state = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        className: el?.className?.toString() || '',
        id: el?.id || '',
        inCalendar: Boolean(el?.closest?.('.calendar-scroll')),
        isFilters: Boolean(el?.classList?.contains('filters-summary')),
      };
    });
    sequence.push(state);
    if (state.isFilters) break;
  }
  expect(sequence.length).toBeGreaterThan(1);
  expect(sequence[0].className).toContain('calendar-scroll');
  const filtersIndex = sequence.findIndex((item) => item.isFilters);
  expect(filtersIndex).toBeGreaterThan(0);
  expect(sequence.slice(0, filtersIndex).every((item) => item.inCalendar)).toBe(true);
  expect(sequence[filtersIndex].isFilters).toBe(true);
  await page.keyboard.press('Tab');
  await expect(page.locator('.types-help-summary')).toBeFocused();
  await expect(page.locator('#filtersDetails')).not.toHaveAttribute('open', '');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('P1-2 tokens semánticos: tipos distintos, contraste AA y materia sin pisar plan o auto', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await freshPage(page);

  const readTokens = () =>
    page.evaluate(() => {
      const styles = getComputedStyle(document.documentElement);
      const read = (name) => styles.getPropertyValue(name).trim();
      return {
        primary: read('--primary'),
        types: Object.fromEntries(
          ['clase', 'examen', 'actividad', 'estudio', 'plan', 'auto'].map((name) => [
            name,
            {
              ink: read(`--type-${name}`),
              bg: read(`--type-${name}-bg`),
              border: read(`--type-${name}-border`),
            },
          ]),
        ),
        bodyBgImage: getComputedStyle(document.body).backgroundImage,
        brandBgImage: getComputedStyle(document.querySelector('.brand-mark')).backgroundImage,
        downloadBgImage: getComputedStyle(document.querySelector('.download-card')).backgroundImage,
      };
    });

  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.locator('#themeToggleBtn').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    }
    const tokens = await readTokens();
    const label = `tema ${theme}`;
    expect(tokens.bodyBgImage, label).toBe('none');
    expect(tokens.brandBgImage, label).toBe('none');
    expect(tokens.downloadBgImage, label).toBe('none');
    for (const [name, color] of Object.entries(tokens.types)) {
      expect(
        contrastRatio(color.ink, color.bg),
        `${label}: ${name} ink/bg`,
      ).toBeGreaterThanOrEqual(4.5);
    }
    if (theme === 'dark') {
      expect(tokens.primary).toBe('#5b9dff');
      const clase = hexHue(tokens.types.clase.ink);
      const estudio = hexHue(tokens.types.estudio.ink);
      const plan = hexHue(tokens.types.plan.ink);
      expect(hueDistance(clase, estudio), 'tono clase/estudio').toBeGreaterThanOrEqual(25);
      expect(hueDistance(estudio, plan), 'tono estudio/plan').toBeGreaterThanOrEqual(25);
      expect(hueDistance(plan, clase), 'tono plan/clase').toBeGreaterThanOrEqual(25);
      // Different families, not three near-identical blues.
      expect(new Set([tokens.types.clase.ink, tokens.types.estudio.ink, tokens.types.plan.ink]).size).toBe(3);
    }
  }

  // A styled subject tints manual blocks with theme-aware tokens, never plan or auto.
  await page.locator('#themeToggleBtn').click(); // back to light
  await page.evaluate(() => {
    const active = localStorage.getItem('plan-estudio-active-profile-v1');
    const key = `plan-estudio-data-v1:${active}`;
    const data = JSON.parse(localStorage.getItem(key));
    data.subjectStyles.Física = { color: '#ff5500', tag: 'Fi' };
    data.subjectStyles.Filosofía = { color: '#8e44ad', tag: 'Fl' };
    data.blocks.push({
      id: 'p1-manual-fisica',
      title: 'Repaso de Física',
      type: 'estudio',
      subject: 'Física',
      day: 3,
      start: '10:00',
      end: '11:00',
      location: 'Biblioteca',
      notes: '',
      date: '',
      studyHours: null,
      seriesId: '',
      reminderMinutes: null,
      studyWindowStart: '',
      studyWindowEnd: '',
      maxDailyMinutes: null,
    });
    data.blocks.push({
      id: 'p1-exam-plan',
      title: 'Examen de Filosofía',
      type: 'examen',
      subject: 'Filosofía',
      day: 5,
      start: '09:00',
      end: '10:00',
      location: '',
      notes: '',
      date: '2026-12-25',
      studyHours: 2,
      seriesId: '',
      reminderMinutes: null,
      studyWindowStart: '09:00',
      studyWindowEnd: '15:00',
      maxDailyMinutes: 120,
    });
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload({ waitUntil: 'networkidle' });

  const readBlock = (selector) =>
    page.locator(selector).first().evaluate((el) => {
      const styles = getComputedStyle(el);
      return {
        hasSubjectAttr: el.hasAttribute('data-subject'),
        ink: styles.getPropertyValue('--block-color').trim(),
        bg: styles.getPropertyValue('--block-bg').trim(),
      };
    });

  const tokensLight = await readTokens();
  const auto = await readBlock('.block--auto');
  expect(auto.hasSubjectAttr).toBe(false);
  expect(auto.ink).toBe(tokensLight.types.auto.ink);
  expect(auto.bg).toBe(tokensLight.types.auto.bg);

  const plan = await readBlock('.block--plan');
  expect(plan.hasSubjectAttr).toBe(false);
  expect(plan.ink).toBe(tokensLight.types.plan.ink);
  expect(plan.bg).toBe(tokensLight.types.plan.bg);

  const manualLight = await readBlock('.block--estudio[data-subject="true"]');
  expect(manualLight.hasSubjectAttr).toBe(true);
  expect(manualLight.ink).not.toBe('#ff5500');
  expect(contrastRatio(manualLight.ink, manualLight.bg)).toBeGreaterThanOrEqual(4.5);

  await page.locator('#themeToggleBtn').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const tokensDark = await readTokens();
  const autoDark = await readBlock('.block--auto');
  expect(autoDark.ink).toBe(tokensDark.types.auto.ink);
  expect(autoDark.bg).toBe(tokensDark.types.auto.bg);
  const planDark = await readBlock('.block--plan');
  expect(planDark.ink).toBe(tokensDark.types.plan.ink);
  const manualDark = await readBlock('.block--estudio[data-subject="true"]');
  expect(manualDark.ink).not.toBe(manualLight.ink);
  expect(contrastRatio(manualDark.ink, manualDark.bg)).toBeGreaterThanOrEqual(4.5);
});

test('P1-2 axe: 0 violaciones con 5 estilos de materia en claro y oscuro', async ({ page }) => {
  await freshPage(page);
  await seedFiveSubjectStyles(page);

  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);

    for (const viewport of AXE_VIEWPORTS) {
      await page.setViewportSize(viewport);
      const label = `${colorScheme} ${viewport.width}px`;
      if (viewport.width <= 920) await expect(page.locator('.mobile-week')).toBeVisible();
      else await expect(page.locator('.calendar-head')).toBeVisible();
      expect(await axeViolations(page), `${label} semana`).toEqual([]);

      await page.locator('#viewMonthsBtn').click();
      await expect(page.locator('.months-view')).toBeVisible();
      expect(await axeViolations(page), `${label} 2 meses`).toEqual([]);
      await page.locator('#viewWeekBtn').click();
    }

    // A styled block's dialog also keeps AA contrast in both themes.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.mobile-week')).toBeVisible();
    const styled = page.locator('.mobile-block[data-subject="true"]').first();
    await expect(styled, `${colorScheme}: bloque con materia estilizada`).toBeVisible();
    await styled.click();
    await page.waitForSelector('#blockDialog[open]');
    expect(await axeViolations(page), `${colorScheme} diálogo de materia`).toEqual([]);
    await page.locator('#cancelBtn').click();
    await page.waitForSelector('#blockDialog', { state: 'hidden' });
  }
});

test('P1-3 tipografía rem: mínimos de 12/13/16 px y zoom al 200 % sin desbordes', async ({ page }) => {
  for (const viewport of [{ width: 360, height: 740 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await freshPage(page);
    const label = `${viewport.width}×${viewport.height}`;

    const smallest = await page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          return node.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        },
      });
      let min = Infinity;
      const offenders = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const el = node.parentElement;
        if (!el || el.closest('[hidden]')) continue;
        const styles = getComputedStyle(el);
        if (styles.display === 'none' || styles.visibility === 'hidden') continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const size = parseFloat(styles.fontSize);
        min = Math.min(min, size);
        if (size < 12) offenders.push(`${el.tagName}.${el.className} ${size}`);
      }
      return { min, offenders };
    });
    expect(smallest.offenders, label).toEqual([]);
    expect(smallest.min, label).toBeGreaterThanOrEqual(12);

    const sizes = await page.evaluate(() => {
      const px = (selector) => parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
      return {
        dayName: px('.mobile-day-tab-name'),
        dayDate: px('.mobile-day-tab-date'),
        blockTitle: px('.mobile-block-title'),
        blockTime: px('.mobile-block-time'),
        blockMeta: px('.mobile-block-meta'),
        blockTag: px('.mobile-block-tag'),
        summary: px('.stats-line'),
        filtersSummary: px('.filters-summary'),
        typesSummary: px('.types-help-summary'),
      };
    });
    expect(sizes.dayName).toBeGreaterThanOrEqual(12);
    expect(sizes.blockTitle).toBeGreaterThanOrEqual(14);
    expect(sizes.blockTime).toBeGreaterThanOrEqual(13);
    expect(sizes.blockMeta).toBeGreaterThanOrEqual(13);
    expect(sizes.summary).toBeGreaterThanOrEqual(13);
    expect(sizes.filtersSummary).toBeGreaterThanOrEqual(13);
    expect(sizes.typesSummary).toBeGreaterThanOrEqual(13);

    // Help and question labels are at least 13 px; inputs are 16 px to avoid iOS zoom.
    await page.locator('.types-help-summary').click();
    expect(
      parseFloat(await page.locator('.types-help .planner-hint').evaluate((el) => getComputedStyle(el).fontSize)),
    ).toBeGreaterThanOrEqual(13);
    await page.locator('.filters-summary').click();
    for (const selector of ['#searchInput', '#filterType', '#filterSubject']) {
      expect(parseFloat(await page.locator(selector).evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    }
    await page.locator('.mobile-add-btn').click();
    await page.waitForSelector('#blockDialog[open]');
    for (const selector of ['#fTitle', '#fSubject', '#fStart', '#fEnd', '#fReminder', '#fNotes']) {
      expect(parseFloat(await page.locator(selector).evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    }
    expect(
      parseFloat(await page.locator('#blockDialog .field-label').first().evaluate((el) => getComputedStyle(el).fontSize)),
    ).toBeGreaterThanOrEqual(13);
    await page.locator('#cancelBtn').click();
    await page.waitForSelector('#blockDialog', { state: 'hidden' });
  }

  // html{font-size:200%} doubles text tokens and keeps the page inside the viewport.
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);
  const mobileSelectors = [
    '.brand h1',
    '#plannerTitle',
    '.period-label',
    '.view-toggle-btn',
    '.mobile-day-tab-name',
    '.mobile-day-tab-date',
    '.mobile-block-title',
    '.mobile-block-time',
    '.mobile-block-meta',
    '.mobile-block-tag',
    '.stats-line',
    '.filters-summary',
    '.types-help-summary',
    '.card .eyebrow',
  ];
  const readSizes = (selectors) =>
    page.evaluate((list) => {
      const result = {};
      for (const selector of list) {
        const el = document.querySelector(selector);
        if (el) result[selector] = parseFloat(getComputedStyle(el).fontSize);
      }
      return result;
    }, selectors);
  const before = await readSizes(mobileSelectors);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  const after = await readSizes(mobileSelectors);
  for (const selector of mobileSelectors) {
    expect(after[selector] / before[selector], selector).toBeCloseTo(2, 2);
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  await page.locator('.filters-summary').click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    'filtros abiertos al 200 %',
  ).toBeLessThanOrEqual(0);
  await page.locator('.filters-summary').click();
  await page.locator('.types-help-summary').click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    'tipos abiertos al 200 %',
  ).toBeLessThanOrEqual(0);

  // Desktop tokens (chips, legend, hint, field labels) also double at 200 % without overflow.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload({ waitUntil: 'networkidle' });
  const desktopSelectors = ['.stat-chip', '.legend', '.planner-hint', '#plannerTitle'];
  const desktopBefore = await readSizes(desktopSelectors);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  const desktopAfter = await readSizes(desktopSelectors);
  for (const selector of desktopSelectors) {
    expect(desktopAfter[selector] / desktopBefore[selector], selector).toBeCloseTo(2, 2);
  }

  // At 200 % root size desktop headers wrap inside their cells (no overlap) and
  // blocks grow with their content instead of clipping it.
  const desktopZoomLayout = await page.evaluate(() => {
    const heads = [...document.querySelectorAll('.calendar-head .day-head')].map((el) => {
      const rect = el.getBoundingClientRect();
      const name = el.querySelector('.day-head-name');
      const meta = el.querySelector('.day-head-meta');
      const nameRect = name.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        nameScrollWidth: name.scrollWidth,
        nameClientWidth: name.clientWidth,
        metaScrollWidth: meta.scrollWidth,
        metaClientWidth: meta.clientWidth,
        nameLeft: nameRect.left,
        nameRight: nameRect.right,
      };
    });
    const timeLabels = [...document.querySelectorAll('.time-gutter .time-label')].map((el) => {
      const rect = el.getBoundingClientRect();
      const gutter = el.closest('.time-gutter').getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        gutterLeft: gutter.left,
        gutterRight: gutter.right,
      };
    });
    const blocks = [...document.querySelectorAll('.block')].map((el) => {
      const rect = el.getBoundingClientRect();
      const time = el.querySelector('.block-time');
      const title = el.querySelector('.block-title');
      const timeRect = time?.getBoundingClientRect();
      const titleStyles = title ? getComputedStyle(title) : null;
      return {
        title: title?.textContent.trim() || '',
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        titleClipped: Boolean(
          title &&
            (title.scrollHeight > title.clientHeight + 3 ||
              ['hidden', 'clip'].includes(titleStyles.overflowY)),
        ),
        block: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
        time: timeRect
          ? { top: timeRect.top, bottom: timeRect.bottom, left: timeRect.left, right: timeRect.right }
          : null,
      };
    });
    return { heads, blocks, timeLabels };
  });
  expect(desktopZoomLayout.heads).toHaveLength(7);
  expect(desktopZoomLayout.timeLabels.length).toBeGreaterThan(0);
  for (const label of desktopZoomLayout.timeLabels) {
    expect(label.left, 'hora de la columna izquierda recortada').toBeGreaterThanOrEqual(
      label.gutterLeft - 0.5,
    );
    expect(label.right, 'hora fuera de su columna').toBeLessThanOrEqual(label.gutterRight + 0.5);
  }
  desktopZoomLayout.heads.forEach((head, index) => {
    expect(head.scrollWidth, `cabecera ${index} desborda`).toBeLessThanOrEqual(head.clientWidth + 1);
    expect(head.nameScrollWidth, `nombre ${index} desborda`).toBeLessThanOrEqual(
      head.nameClientWidth + 1,
    );
    expect(head.metaScrollWidth, `meta ${index} desborda`).toBeLessThanOrEqual(
      head.metaClientWidth + 1,
    );
    expect(head.nameLeft, `nombre ${index} sale por la izquierda`).toBeGreaterThanOrEqual(
      head.left - 0.5,
    );
    expect(head.nameRight, `nombre ${index} sale por la derecha`).toBeLessThanOrEqual(
      head.right + 0.5,
    );
    if (index > 0) {
      const previous = desktopZoomLayout.heads[index - 1];
      expect(previous.right, `cabeceras ${index - 1}/${index} solapadas`).toBeLessThanOrEqual(
        head.left + 0.5,
      );
    }
  });
  expect(desktopZoomLayout.blocks.length).toBeGreaterThan(0);
  for (const block of desktopZoomLayout.blocks) {
    const label = `bloque «${block.title}»`;
    expect(block.scrollHeight, `${label}: recorte vertical`).toBeLessThanOrEqual(
      block.clientHeight + 1,
    );
    expect(block.titleClipped, `${label}: título recortado`).toBe(false);
    if (block.time) {
      expect(block.time.top, `${label}: hora arriba`).toBeGreaterThanOrEqual(block.block.top - 0.5);
      expect(block.time.bottom, `${label}: hora abajo`).toBeLessThanOrEqual(
        block.block.bottom + 0.5,
      );
      expect(block.time.left, `${label}: hora izquierda`).toBeGreaterThanOrEqual(
        block.block.left - 0.5,
      );
      expect(block.time.right, `${label}: hora derecha`).toBeLessThanOrEqual(
        block.block.right + 0.5,
      );
    }
  }

  await page.locator('#addBtn').click();
  await page.waitForSelector('#blockDialog[open]');
  const fieldLabelSize = parseFloat(
    await page.locator('#blockDialog .field-label').first().evaluate((el) => getComputedStyle(el).fontSize),
  );
  expect(fieldLabelSize).toBeGreaterThanOrEqual(26);
  await page.locator('#cancelBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    'escritorio al 200 %',
  ).toBeLessThanOrEqual(0);

});

test('P1-3 reflujo móvil y zoom 200 % sin recortes (160, 180, 195 y CSS zoom)', async ({ page }) => {
  await freshPage(page);
  // 200 % browser zoom on a phone equals a 160/180/195 CSS px viewport: reflow
  // without horizontal overflow, controls in view and no clipped content.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
    document.documentElement.style.zoom = '';
  });
  const auditNarrowLayout = () =>
    page.evaluate(() => {
      const visible = (el) => {
        const styles = getComputedStyle(el);
        if (styles.display === 'none' || styles.visibility === 'hidden') return false;
        if (el.closest('[hidden]') || el.classList.contains('skip-link')) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      };
      const controls = [
        ...document.querySelectorAll(
          'button, a[href], input:not([type="hidden"]), select, textarea, summary',
        ),
      ]
        .filter(visible)
        .map((el) => {
          const rect = el.getBoundingClientRect();
          return {
            name: el.id || el.className?.toString().split(' ')[0] || el.tagName,
            left: rect.left,
            right: rect.right,
            width: rect.width,
            height: rect.height,
          };
        });
      const keySelectors = [
        '.topbar-actions .btn',
        '.profile-current',
        '.share-plan-btn',
        '.view-toggle',
        '.view-toggle-btn',
        '.card-head',
        '.card-head h2',
        '.count-badge',
        '.switch',
        '.filters-summary',
        '.types-help-summary',
        '#installIosBtn',
        '.mobile-day-tab',
        '.mobile-block',
      ];
      const clipped = [];
      for (const selector of keySelectors) {
        for (const el of document.querySelectorAll(selector)) {
          if (!visible(el)) continue;
          if (el.scrollWidth > el.clientWidth + 1) {
            clipped.push(`${selector} ${el.scrollWidth}/${el.clientWidth}`);
          }
        }
      }
      return {
        viewportWidth: window.innerWidth,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        controls,
        clipped,
      };
    });
  const topbarControls = ['#themeToggleBtn', '#printBtn', '#addBtn', '#profileMenuBtn', '#sharePlanBtn'];

  for (const viewport of [
    { width: 160, height: 284 },
    { width: 180, height: 370 },
    { width: 195, height: 422 },
  ]) {
    await page.setViewportSize(viewport);
    await page.reload({ waitUntil: 'networkidle' });
    const zoom = await auditNarrowLayout();
    const label = `zoom navegador ${viewport.width}px`;
    expect(zoom.overflow, `${label}: scroll horizontal de página`).toBeLessThanOrEqual(0);
    expect(zoom.clipped, `${label}: contenido recortado`).toEqual([]);
    for (const control of zoom.controls) {
      expect(control.left, `${label}: ${control.name} izquierda`).toBeGreaterThanOrEqual(-0.5);
      expect(control.right, `${label}: ${control.name} derecha`).toBeLessThanOrEqual(
        zoom.viewportWidth + 0.5,
      );
    }
    for (const selector of topbarControls) {
      const control = zoom.controls.find((item) => item.name === selector.slice(1));
      expect(control, `${label}: ${selector}`).toBeTruthy();
      expect(control.width, `${label}: ${selector} ancho`).toBeGreaterThanOrEqual(44);
      expect(control.height, `${label}: ${selector} alto`).toBeGreaterThanOrEqual(44);
    }
  }

  // 200 % CSS zoom on 320/360 px: same wrapped layout, no page overflow or clip.
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 360, height: 740 },
  ]) {
    await page.setViewportSize(viewport);
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => {
      document.documentElement.style.zoom = '2';
    });
    const zoom = await auditNarrowLayout();
    const label = `zoom CSS ${viewport.width}px`;
    expect(zoom.overflow, `${label}: scroll horizontal de página`).toBeLessThanOrEqual(0);
    expect(zoom.clipped, `${label}: contenido recortado`).toEqual([]);
    for (const control of zoom.controls) {
      expect(control.left, `${label}: ${control.name} izquierda`).toBeGreaterThanOrEqual(-0.5);
      expect(control.right, `${label}: ${control.name} derecha`).toBeLessThanOrEqual(
        zoom.viewportWidth + 0.5,
      );
    }
    for (const selector of topbarControls) {
      const control = zoom.controls.find((item) => item.name === selector.slice(1));
      expect(control, `${label}: ${selector}`).toBeTruthy();
      expect(control.width, `${label}: ${selector} ancho`).toBeGreaterThanOrEqual(44);
      expect(control.height, `${label}: ${selector} alto`).toBeGreaterThanOrEqual(44);
    }
    await page.evaluate(() => {
      document.documentElement.style.zoom = '';
    });
  }
  await page.reload({ waitUntil: 'networkidle' });
});

test('P1-3 modales a 160/180/195 y CSS zoom 2: contenido dentro, sin recorte horizontal y cerrables', async ({ page }) => {
  const cases = [
    { label: '160×284', width: 160, height: 284, zoom: false },
    { label: '180×370', width: 180, height: 370, zoom: false },
    { label: '195×422', width: 195, height: 422, zoom: false },
    { label: 'CSS zoom 2 320×568', width: 320, height: 568, zoom: true },
    { label: 'CSS zoom 2 360×740', width: 360, height: 740, zoom: true },
  ];
  const dialogs = [
    {
      name: 'Perfiles',
      open: async () => page.locator('#profileMenuBtn').click(),
      dialog: '#profileDialog',
      close: '#closeProfileDialog',
    },
    {
      name: 'Materias',
      open: async () => {
        const summary = page.locator('.filters-summary');
        if (
          (await summary.isVisible()) &&
          !(await page.locator('#filtersDetails').getAttribute('open'))
        ) {
          await summary.click();
        }
        await page.locator('#subjectsBtn').click();
      },
      dialog: '#subjectsDialog',
      close: '#closeSubjectsDialog',
    },
    {
      name: 'Compartir',
      open: async () => page.locator('#sharePlanBtn').click(),
      dialog: '#shareDialog',
      close: '#closeShareDialog',
    },
    {
      name: 'Guía',
      open: async () => page.locator('#guideBtn').click(),
      dialog: '#guideDialog',
      close: '#closeGuideDialog',
    },
  ];
  for (const view of cases) {
    await page.setViewportSize({ width: view.width, height: view.height });
    await freshPage(page);
    if (view.zoom) {
      await page.evaluate(() => {
        document.documentElement.style.zoom = '2';
      });
      await page.waitForTimeout(80);
    }
    for (const modal of dialogs) {
      const label = `${view.label} ${modal.name}`;
      await modal.open();
      await page.waitForSelector(`${modal.dialog}[open]`);
      await page.waitForTimeout(80);
      const layout = await page.evaluate(
        ({ dialogSelector, closeSelector }) => {
          const dialog = document.querySelector(dialogSelector);
          const dialogRect = dialog.getBoundingClientRect();
          const close = document.querySelector(closeSelector);
          const closeRect = close.getBoundingClientRect();
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const outside = [];
          const clipped = [];
          for (const el of dialog.querySelectorAll('*')) {
            if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
            const styles = getComputedStyle(el);
            if (styles.display === 'none' || styles.visibility === 'hidden') continue;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            if (rect.left < -0.5 || rect.right > vw + 0.5) {
              outside.push(
                `${el.id || el.className || el.tagName} ${rect.left.toFixed(1)}–${rect.right.toFixed(1)}`,
              );
            }
            const isField = ['INPUT', 'TEXTAREA', 'SELECT', 'OPTION'].includes(el.tagName);
            if (
              !isField &&
              ['hidden', 'clip'].includes(styles.overflowX) &&
              el.scrollWidth > el.clientWidth + 1
            ) {
              clipped.push(`${el.id || el.className || el.tagName} ${el.scrollWidth}/${el.clientWidth}`);
            }
          }
          return {
            vw,
            vh,
            docOverflow: document.documentElement.scrollWidth - vw,
            dialog: {
              left: dialogRect.left,
              right: dialogRect.right,
              top: dialogRect.top,
              bottom: dialogRect.bottom,
              horizontalOverflow: dialog.scrollWidth > dialog.clientWidth + 1,
            },
            outside,
            clipped,
            closeInside:
              closeRect.left >= -0.5 &&
              closeRect.right <= vw + 0.5 &&
              closeRect.top >= -0.5 &&
              closeRect.bottom <= vh + 0.5,
          };
        },
        { dialogSelector: modal.dialog, closeSelector: modal.close },
      );
      expect(layout.docOverflow, `${label}: overflow de página`).toBeLessThanOrEqual(0);
      expect(layout.dialog.left, `${label}: borde izquierdo`).toBeGreaterThanOrEqual(-0.5);
      expect(layout.dialog.right, `${label}: borde derecho`).toBeLessThanOrEqual(layout.vw + 0.5);
      expect(layout.dialog.top, `${label}: borde superior`).toBeGreaterThanOrEqual(-0.5);
      expect(layout.dialog.bottom, `${label}: borde inferior`).toBeLessThanOrEqual(layout.vh + 0.5);
      expect(layout.dialog.horizontalOverflow, `${label}: scroll horizontal interno`).toBe(false);
      expect(layout.outside, `${label}: elementos fuera del viewport`).toEqual([]);
      expect(layout.clipped, `${label}: texto recortado`).toEqual([]);
      expect(layout.closeInside, `${label}: botón de cerrar fuera`).toBe(true);
      await page.locator(modal.close).click();
      await page.waitForSelector(modal.dialog, { state: 'hidden' });
    }
  }
});

test('P1-4 breakpoint 920: agenda móvil en tablet/horizontal y escritorio en 1280', async ({ page }) => {
  for (const viewport of [{ width: 768, height: 1024 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await freshPage(page);
    const label = `${viewport.width}×${viewport.height}`;
    await expect(page.locator('.mobile-week')).toBeVisible();
    await expect(page.locator('.calendar-head')).toHaveCount(0);
    await expect(page.locator('.mobile-day-strip')).toBeVisible();
    const metrics = await page.evaluate(() => {
      const planner = document.querySelector('.planner-card').getBoundingClientRect();
      const sidebar = document.querySelector('.sidebar').getBoundingClientRect();
      const strip = document.querySelector('.mobile-day-strip').getBoundingClientRect();
      const block = document.querySelector('.mobile-block').getBoundingClientRect();
      const calendarScroll = document.querySelector('.calendar-scroll');
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        calendarOverflow: calendarScroll.scrollWidth - calendarScroll.clientWidth,
        stripTop: strip.top,
        stripBottom: strip.bottom,
        blockTop: block.top,
        blockBottom: block.bottom,
        plannerLeft: planner.left,
        plannerRight: planner.right,
        plannerTop: planner.top,
        plannerBottom: planner.bottom,
        sidebarLeft: sidebar.left,
        sidebarTop: sidebar.top,
        sidebarWidth: sidebar.width,
      };
    });
    expect(metrics.overflow, label).toBeLessThanOrEqual(0);
    expect(metrics.calendarOverflow, label).toBeLessThanOrEqual(0);
    expect(metrics.stripTop, label).toBeGreaterThanOrEqual(0);
    expect(metrics.stripBottom, label).toBeLessThanOrEqual(viewport.height);
    if (viewport.width === 844) {
      expect(metrics.blockTop, label).toBeGreaterThanOrEqual(0);
      expect(metrics.blockBottom, label).toBeLessThanOrEqual(viewport.height);
      // Landscape short viewport: planner and sidebar side by side, not overlapping.
      expect(metrics.sidebarLeft, label).toBeGreaterThanOrEqual(metrics.plannerRight - 0.5);
      expect(Math.abs(metrics.sidebarTop - metrics.plannerTop), label).toBeLessThanOrEqual(2);
      expect(metrics.sidebarWidth, label).toBeGreaterThan(200);
    } else {
      // Tablet portrait stacks the sidebar below the planner.
      expect(metrics.sidebarTop, label).toBeGreaterThanOrEqual(metrics.plannerBottom - 0.5);
      expect(metrics.blockTop, label).toBeLessThanOrEqual(600);
    }

    // Two-month calendar also uses the mobile full-cell day targets at tablet width.
    await page.locator('#viewMonthsBtn').click();
    await expect(page.locator('.months-view')).toBeVisible();
    const monthDay = await page.locator('.month-day').first().evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    expect(monthDay.width, `${label} month-day ancho`).toBeGreaterThanOrEqual(44);
    expect(monthDay.height, `${label} month-day alto`).toBeGreaterThanOrEqual(44);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      label,
    ).toBeLessThanOrEqual(0);
    await page.locator('#viewWeekBtn').click();
  }

  // 1280 keeps the desktop grid, toolbar, legend and sidebar beside the planner.
  await page.setViewportSize({ width: 1280, height: 800 });
  await freshPage(page);
  await expect(page.locator('.calendar-head')).toBeVisible();
  await expect(page.locator('.mobile-week')).toHaveCount(0);
  await expect(page.locator('.day-col')).toHaveCount(7);
  await expect(page.locator('.planner-head .legend')).toBeVisible();
  await expect(page.locator('.planner-hint')).toBeVisible();
  const desktop = await page.evaluate(() => {
    const planner = document.querySelector('.planner-card').getBoundingClientRect();
    const sidebar = document.querySelector('.sidebar').getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      sidebarLeft: sidebar.left,
      plannerRight: planner.right,
      sidebarTop: sidebar.top,
      plannerTop: planner.top,
    };
  });
  expect(desktop.overflow).toBeLessThanOrEqual(0);
  expect(desktop.sidebarLeft).toBeGreaterThanOrEqual(desktop.plannerRight - 0.5);
  expect(Math.abs(desktop.sidebarTop - desktop.plannerTop)).toBeLessThanOrEqual(2);
});

test('P1-3 bloques contiguos del mismo día: sin solape ni recorte al 100 % y al 200 %', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await freshPage(page);
  await seedContiguousBlocks(page);
  await expect(page.locator('[data-block-id="r1"]')).toBeVisible();

  const readBlocks = () =>
    page.evaluate(() => {
      const blocks = [...document.querySelectorAll('.day-col .block')].map((el) => {
        const rect = el.getBoundingClientRect();
        const children = [...el.querySelectorAll('.block-head, .block-title, .block-time, .block-meta')]
          .filter((child) => getComputedStyle(child).display !== 'none');
        return {
          id: el.dataset.blockId,
          title: el.querySelector('.block-title')?.textContent.trim() || '',
          day: el.closest('.day-col')?.dataset.day || '',
          block: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
          childOut: children.some((child) => {
            const childRect = child.getBoundingClientRect();
            return (
              childRect.top < rect.top - 0.5 ||
              childRect.bottom > rect.bottom + 0.5 ||
              childRect.left < rect.left - 0.5 ||
              childRect.right > rect.right + 0.5
            );
          }),
          titleClipped: children.some((child) =>
            ['hidden', 'clip'].includes(getComputedStyle(child).overflowY),
          ),
        };
      });
      return {
        blocks,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });

  const assertNoOverlapOrClip = async (label) => {
    const { blocks, overflow } = await readBlocks();
    expect(overflow, `${label}: overflow horizontal`).toBeLessThanOrEqual(0);
    const ids = blocks.map((block) => block.id);
    for (const id of ['r1', 'r2', 'r3', 'r4', 'r5']) {
      expect(ids, `${label}: falta el bloque ${id}`).toContain(id);
    }
    for (let i = 0; i < blocks.length; i += 1) {
      const a = blocks[i];
      expect(a.scrollHeight, `${label}: «${a.title}» recortado`).toBeLessThanOrEqual(
        a.clientHeight + 1,
      );
      expect(a.childOut, `${label}: texto de «${a.title}» fuera del bloque`).toBe(false);
      expect(a.titleClipped, `${label}: título de «${a.title}» recortado`).toBe(false);
      for (let j = i + 1; j < blocks.length; j += 1) {
        const b = blocks[j];
        if (a.day !== b.day) continue;
        const overlapX = Math.min(a.block.right, b.block.right) - Math.max(a.block.left, b.block.left);
        const overlapY = Math.min(a.block.bottom, b.block.bottom) - Math.max(a.block.top, b.block.top);
        expect(
          overlapX > 1 && overlapY > 1,
          `${label}: «${a.title}» y «${b.title}» se solapan ${overlapX.toFixed(1)}×${overlapY.toFixed(1)} px`,
        ).toBe(false);
      }
    }
    const byId = Object.fromEntries(blocks.map((block) => [block.id, block]));
    expect(byId.r1.block.bottom, `${label}: r1/r2 contiguos`).toBeLessThanOrEqual(
      byId.r2.block.top + 0.5,
    );
    expect(byId.r2.block.bottom, `${label}: r2/r3 contiguos`).toBeLessThanOrEqual(
      byId.r3.block.top + 0.5,
    );
    expect(byId.r4.block.bottom, `${label}: r4/r5 contiguos`).toBeLessThanOrEqual(
      byId.r5.block.top + 0.5,
    );
  };

  await assertNoOverlapOrClip('100 %');
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await page.waitForFunction(() => {
    const blocks = [...document.querySelectorAll('.day-col .block')];
    for (let i = 0; i < blocks.length; i += 1) {
      const a = blocks[i];
      const aRect = a.getBoundingClientRect();
      for (let j = i + 1; j < blocks.length; j += 1) {
        const b = blocks[j];
        if (a.closest('.day-col') === b.closest('.day-col')) {
          const bRect = b.getBoundingClientRect();
          const overlapX = Math.min(aRect.right, bRect.right) - Math.max(aRect.left, bRect.left);
          const overlapY = Math.min(aRect.bottom, bRect.bottom) - Math.max(aRect.top, bRect.top);
          if (overlapX > 1 && overlapY > 1) return false;
        }
      }
    }
    return true;
  });
  await assertNoOverlapOrClip('200 %');
});

test('P1-2/P1-3 cinco materias: bloques sin solapes al 100 % y 200 % y axe sin incomplete por solape', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await freshPage(page);
  await seedDenseSubjectWeek(page);
  await expect(page.locator('.day-col .block').first()).toBeVisible();

  const readDenseBlocks = () =>
    page.evaluate(() => {
      const blocks = [...document.querySelectorAll('.day-col .block')].map((el) => {
        const rect = el.getBoundingClientRect();
        const children = [
          ...el.querySelectorAll('.block-head, .block-title, .block-time, .block-meta'),
        ].filter((child) => getComputedStyle(child).display !== 'none');
        return {
          id: el.dataset.blockId,
          title: el.querySelector('.block-title')?.textContent.trim() || '',
          subject: el.matches('[data-subject="true"]'),
          day: el.closest('.day-col')?.dataset.day || '',
          rect: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
          clipped:
            el.scrollHeight > el.clientHeight + 1 ||
            children.some((child) => {
              const childRect = child.getBoundingClientRect();
              return (
                childRect.top < rect.top - 0.5 ||
                childRect.bottom > rect.bottom + 0.5 ||
                childRect.left < rect.left - 0.5 ||
                childRect.right > rect.right + 0.5 ||
                ['hidden', 'clip'].includes(getComputedStyle(child).overflowY)
              );
            }),
        };
      });
      const overlaps = [];
      for (let i = 0; i < blocks.length; i += 1) {
        for (let j = i + 1; j < blocks.length; j += 1) {
          const a = blocks[i];
          const b = blocks[j];
          const overlapX =
            Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
          const overlapY =
            Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
          if (overlapX > 1 && overlapY > 1) {
            overlaps.push(
              `${a.title} / ${b.title} ${overlapX.toFixed(1)}×${overlapY.toFixed(1)}`,
            );
          }
        }
      }
      return {
        blocks,
        overlaps,
        clipped: blocks.filter((block) => block.clipped).map((block) => block.title),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });

  const assertDense = async (label) => {
    const result = await readDenseBlocks();
    expect(result.blocks.length, `${label}: bloques visibles`).toBeGreaterThanOrEqual(12);
    expect(
      new Set(result.blocks.filter((block) => block.subject).map((block) => block.title.split(' ')[0]))
        .size,
      `${label}: materias estilizadas`,
    ).toBe(5);
    expect(result.overflow, `${label}: overflow horizontal`).toBeLessThanOrEqual(0);
    expect(result.overlaps, `${label}: solapes entre bloques`).toEqual([]);
    expect(result.clipped, `${label}: bloques recortados`).toEqual([]);
  };

  const expectNoAxeOverlapIncomplete = async (label) => {
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations, `${label}: violaciones axe`).toEqual([]);
    const overlapIncomplete = results.incomplete.flatMap((rule) =>
      rule.nodes
        .filter((node) => /overlap/i.test(node.failureSummary || ''))
        .map((node) => `${rule.id} ${node.target.join(' ')}`),
    );
    expect(overlapIncomplete, `${label}: incomplete de axe por solape`).toEqual([]);
  };

  await assertDense('100 %');
  await expectNoAxeOverlapIncomplete('100 %');
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await page.waitForFunction(() => {
    const blocks = [...document.querySelectorAll('.day-col .block')];
    for (let i = 0; i < blocks.length; i += 1) {
      for (let j = i + 1; j < blocks.length; j += 1) {
        const a = blocks[i].getBoundingClientRect();
        const b = blocks[j].getBoundingClientRect();
        const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (overlapX > 1 && overlapY > 1) return false;
      }
    }
    return true;
  });
  await assertDense('200 %');
  await expectNoAxeOverlapIncomplete('200 %');
});

test('P1-4 .card-head: switch y contadores comparten fila con el título en layouts normales', async ({ page }) => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 844, height: 390 },
    { width: 390, height: 844 },
    { width: 360, height: 740 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    await freshPage(page);
    const label = `${viewport.width}×${viewport.height}`;
    const cards = await page.evaluate(() =>
      [...document.querySelectorAll('.sidebar .card')].map((card) => {
        const head = card.querySelector('.card-head');
        const title = head.querySelector(':scope > div');
        const control = head.querySelector('.switch, .count-badge');
        const headRect = head.getBoundingClientRect();
        const titleRect = title.getBoundingClientRect();
        const controlRect = control.getBoundingClientRect();
        return {
          card: card.className.split(' ').find((cls) => cls.endsWith('-card')) || card.className,
          wrapped: controlRect.top >= titleRect.bottom - 0.5,
          extraHeight: headRect.height - Math.max(titleRect.height, controlRect.height),
          rightGap: headRect.right - controlRect.right,
        };
      }),
    );
    // DOM order follows the mobile visual order; desktop reorders reserve first via CSS.
    expect(cards.map((card) => card.card), label).toEqual([
      'exams-card',
      'plan-card',
      'auto-card',
    ]);
    for (const card of cards) {
      expect(card.wrapped, `${label}: ${card.card} parte el control a otra fila`).toBe(false);
      expect(card.extraHeight, `${label}: ${card.card} gana altura de fila`).toBeLessThanOrEqual(1);
      expect(card.rightGap, `${label}: ${card.card} control no alineado a la derecha`).toBeLessThanOrEqual(1);
    }
  }
});

test('P1-4 foco al cruzar 920: filtros, búsqueda y tipos conservan foco y valor', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);

  // Wait for the viewport, the matchMedia breakpoint and the synced chrome
  // state before moving on; rapid back-to-back resizes can coalesce events.
  const settleBreakpoint = async (mobile) => {
    await page.waitForFunction(
      (isMobile) =>
        window.matchMedia('(max-width: 920px)').matches === isMobile &&
        document.querySelector('#filtersDetails').open === !isMobile,
      mobile,
    );
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
  };

  await page.locator('.filters-summary').focus();
  await expect(page.locator('.filters-summary')).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 800 });
  await settleBreakpoint(false);
  await expect(page.locator('#searchInput')).toBeFocused();
  await expect(page.locator('#filtersDetails')).toHaveAttribute('open', '');

  await page.locator('#searchInput').fill('Historia');
  await expect(page.locator('#searchInput')).toBeFocused();
  await expect(page.locator('#filterCount')).toHaveText('1 activo');
  await page.setViewportSize({ width: 390, height: 844 });
  await settleBreakpoint(true);
  await expect(page.locator('.filters-summary')).toBeFocused();
  await expect(page.locator('#searchInput')).toHaveValue('Historia');
  await expect(page.locator('#filtersDetails')).not.toHaveAttribute('open', '');

  await page.locator('.filters-summary').click();
  await page.locator('#searchInput').focus();
  await expect(page.locator('#searchInput')).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 800 });
  await settleBreakpoint(false);
  await expect(page.locator('#searchInput')).toBeFocused();
  await expect(page.locator('#searchInput')).toHaveValue('Historia');

  await page.setViewportSize({ width: 390, height: 844 });
  await settleBreakpoint(true);
  await expect(page.locator('.filters-summary')).toBeFocused();
  await expect(page.locator('#searchInput')).toHaveValue('Historia');

  // «Tipos y ayuda» is hidden on desktop: focus moves to a visible control.
  await page.locator('.types-help-summary').focus();
  await expect(page.locator('.types-help-summary')).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 800 });
  await settleBreakpoint(false);
  await expect(page.locator('#searchInput')).toBeFocused();
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  await settleBreakpoint(true);
  await expect(page.locator('.filters-summary')).toBeFocused();
  await page.locator('.types-help-summary').focus();
  await expect(page.locator('.types-help-summary')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#typesHelp')).toHaveAttribute('open', '');
  await page.setViewportSize({ width: 1280, height: 800 });
  await settleBreakpoint(false);
  await expect(page.locator('#searchInput')).toBeFocused();
  await expect(page.locator('#typesHelp')).not.toHaveAttribute('open', '');
});
