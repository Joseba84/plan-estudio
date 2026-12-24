import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expectCardStatus, freshPage, isoPlusDays, readActiveState } from './helpers.js';

async function createExamWithPlan(page) {
  await page.locator('#addExamBtn').click();
  await page.waitForSelector('#blockDialog[open]');
  await page.locator('#fTitle').fill('Examen de Historia');
  await page.locator('#fSubject').fill('Historia');
  await page.locator('#fDate').fill(isoPlusDays(9));
  await page.locator('#fStudyHours').fill('2');
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  await expect(page.locator('.plan-session-omit').first()).toBeAttached();
}

function activeElementInfo(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    return {
      tag: el?.tagName,
      mobileDate: el?.dataset?.mobileDate || '',
      blockId: el?.dataset?.blockId || '',
      id: el?.id || '',
    };
  });
}

const AXE_VIEWPORTS = [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

async function expectNoAxe(page, label) {
  const results = await new AxeBuilder({ page }).analyze();
  const summary = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    targets: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
  }));
  expect(summary, label).toEqual([]);
}

async function expectNoAxeViolations(page, label) {
  await expectNoAxe(page, `${label} week`);
  await page.locator('#viewMonthsBtn').click();
  await expect(page.locator('.months-view')).toBeVisible();
  await expectNoAxe(page, `${label} twoMonths`);
}

const AXE_DIALOGS = [
  ['#addBtn', '#blockDialog', '#cancelBtn'],
  ['#addExamBtn', '#blockDialog', '#cancelBtn'],
  ['.plan-edit-btn', '#blockDialog', '#cancelBtn'],
  ['#profileMenuBtn', '#profileDialog', '#closeProfileDialog'],
  ['#subjectsBtn', '#subjectsDialog', '#closeSubjectsDialog'],
  ['#guideBtn', '#guideDialog', '#closeGuideDialog'],
  ['#sharePlanBtn', '#shareDialog', '#closeShareDialog'],
];

for (const colorScheme of ['light', 'dark']) {
  test(`axe: inicio y vista 2 meses sin violaciones (${colorScheme})`, async ({ page }) => {
    // Sin transiciones para que axe mida los colores finales.
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await freshPage(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);

    for (const viewport of AXE_VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.reload({ waitUntil: 'networkidle' });
      await expectNoAxeViolations(page, `${colorScheme} ${viewport.width}px`);
    }

    // Con un examen: lista de exámenes, plan de estudio, sesiones y diálogos.
    await createExamWithPlan(page);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.reload({ waitUntil: 'networkidle' });
      await expectNoAxeViolations(page, `${colorScheme} ${width}px con examen`);
      await page.locator('#viewWeekBtn').click();
      if (width <= 920 && !(await page.locator('#filtersDetails').getAttribute('open'))) {
        await page.locator('.filters-summary').click();
      }
      for (const [opener, dialog, close] of AXE_DIALOGS) {
        await page.locator(opener).click();
        await page.waitForSelector(`${dialog}[open]`);
        await expectNoAxe(page, `${colorScheme} ${width}px ${dialog}`);
        await page.locator(close).click();
        await page.waitForSelector(dialog, { state: 'hidden' });
      }
    }
  });
}

// Visible interactive controls of the open dialog (or the page) smaller than 44×44 px.
function controlsUnder44(page) {
  return page.evaluate(() => {
    const dialog = document.querySelector('dialog[open]');
    const selector =
      'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
    return [...(dialog || document).querySelectorAll(selector)]
      .filter((el) => (dialog || !el.closest('dialog')) && !el.matches('.calendar-scroll'))
      .map((el) => ({ el, rect: el.getBoundingClientRect() }))
      .filter(
        ({ el, rect }) =>
          rect.width > 0 &&
          rect.height > 0 &&
          rect.bottom + window.scrollY > 0 && // skip link parked off-screen
          getComputedStyle(el).visibility !== 'hidden' &&
          (rect.width < 44 || rect.height < 44),
      )
      .map(({ el, rect }) => {
        const name = el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`;
        return `${name} ${Math.round(rect.width * 10) / 10}×${Math.round(rect.height * 10) / 10}`;
      });
  });
}

// Every listed group must be visible (so a missing control fails the test) and no
// visible control, listed or not, may be smaller than 44×44 px or scroll the page.
async function expectTouchTargets(page, label, groups) {
  for (const group of groups) {
    await expect(page.locator(group).first(), `${label}: falta ${group}`).toBeVisible();
  }
  expect(await controlsUnder44(page), label).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `${label}: scroll horizontal`).toBeLessThanOrEqual(0);
}

async function openDialog(page, opener, dialog) {
  await page.locator(opener).first().click();
  await page.waitForSelector(`${dialog}[open]`);
}

async function closeDialog(page, closer, dialog) {
  await page.locator(closer).first().click();
  await page.waitForSelector(dialog, { state: 'hidden' });
}

for (const width of [320, 360, 390, 412, 720]) {
  test(`móvil ${width}px: todos los controles miden al menos 44×44 px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await freshPage(page);
    await createExamWithPlan(page);

    await expectTouchTargets(page, 'semana', [
      '#themeToggleBtn', '#printBtn', '#profileMenuBtn', '#sharePlanBtn', '#viewWeekBtn',
      '#viewMonthsBtn', '#prevPeriodBtn', '#nextPeriodBtn', '#todayBtn', '.filters-summary',
      '.types-help-summary', '.mobile-day-tab', '.mobile-block', '.mobile-add-btn', '.exam-item',
      '#addExamBtn', '.plan-session-btn', '.plan-session-omit', '.plan-edit-btn',
      '#autoEnabled', '#autoSubject', '#autoDays input', '#autoStart', '#autoEnd',
      '.footer-actions .link-btn',
    ]);

    // Filters are collapsed behind a disclosure on mobile; open it to use them.
    await expect(page.locator('#filtersDetails')).not.toHaveAttribute('open', '');
    await page.locator('.filters-summary').click();
    await expect(page.locator('#filtersDetails')).toHaveAttribute('open', '');
    await expectTouchTargets(page, 'filtros abiertos', [
      '#searchInput', '#filterType', '#filterSubject', '#subjectsBtn',
    ]);
    await page.locator('#searchInput').fill('Historia');
    await expectTouchTargets(page, 'filtros activos', ['#clearFiltersBtn']);
    await page.locator('#clearFiltersBtn').click();
    await expect(page.locator('#searchInput')).toHaveValue('');
    await page.locator('.filters-summary').click();
    await expect(page.locator('#filtersDetails')).not.toHaveAttribute('open', '');

    // Omitting a suggestion and a plan session shows their «Restaurar» buttons.
    await openDialog(page, '.mobile-block--auto', '#blockDialog');
    await closeDialog(page, '#deleteBlockBtn', '#blockDialog');
    await page.locator('.plan-session-omit').first().click();
    await expectTouchTargets(page, 'restaurar', ['#restoreAutoBtn', '.plan-restore-btn']);

    await page.locator('#viewMonthsBtn').click();
    await expectTouchTargets(page, '2 meses', ['.month-day']);
    // The two-month range wraps instead of being clipped.
    const label = await page.locator('#periodLabel').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(label, 'etiqueta del periodo recortada').toBeLessThanOrEqual(0);
    // Below 360 px the 7 × 44 px grid scrolls inside the calendar: hint it and
    // keep the month title in view; wider screens fit it and show no hint.
    const scroller = page.locator('.calendar-scroll');
    const scrolls = await scroller.evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(scrolls, 'scroll interno de 2 meses').toBe(width < 360);
    if (scrolls) {
      await expect(page.locator('#mobileScrollHint')).toBeVisible();
      await expect(page.locator('#mobileScrollHint')).toContainText('Desliza para ver el domingo');
      await expect(scroller).toHaveAttribute('aria-label', /desplázate horizontalmente/);
      await scroller.evaluate((el) => {
        el.scrollLeft = el.scrollWidth;
      });
      const titleClipped = await page.locator('.month-title').first().evaluate(
        (title) =>
          title.getBoundingClientRect().left <
          title.closest('.calendar-scroll').getBoundingClientRect().left,
      );
      expect(titleClipped, 'título del mes recortado').toBe(false);
    } else {
      await expect(page.locator('#mobileScrollHint')).toBeHidden();
      await expect(scroller).not.toHaveAttribute('aria-label', /desplázate/);
    }
    await page.locator('#viewWeekBtn').click();

    await openDialog(page, '.mobile-add-btn', '#blockDialog');
    await expectTouchTargets(page, 'nuevo bloque', [
      '#closeDialog', '.type-option input', '#fTitle', '#fSubject', '#fLocation', '#fDays input',
      '#fRepeatWeekly', '#fRepeatOnce', '#fStart', '#fEnd', '#fReminder', '#fNotes', '#saveBtn',
      '#cancelBtn',
    ]);
    await closeDialog(page, '#cancelBtn', '#blockDialog');

    await openDialog(page, '#addExamBtn', '#blockDialog');
    await expectTouchTargets(page, 'nuevo examen', ['#fStudyPlan']);
    await closeDialog(page, '#cancelBtn', '#blockDialog');

    await openDialog(page, '.plan-edit-btn', '#blockDialog');
    await expectTouchTargets(page, 'editar examen', [
      '#fDate', '#fStudyHours', '#fStudyWindowStart', '#fStudyWindowEnd', '#fMaxDaily',
      '#examPlanBtn', '#deleteBlockBtn',
    ]);
    await closeDialog(page, '#cancelBtn', '#blockDialog');

    // Editing a multi-day event offers «Aplicar a todos los días del evento».
    await openDialog(page, '.mobile-add-btn', '#blockDialog');
    await page.locator('#fTitle').fill('Entrenamiento');
    await page.locator('#fDays input[value="6"]').check();
    await closeDialog(page, '#saveBtn', '#blockDialog');
    await openDialog(page, '.mobile-block:has-text("Entrenamiento")', '#blockDialog');
    await expectTouchTargets(page, 'evento de varios días', ['#applySeriesCheckbox', '.series-check']);
    await closeDialog(page, '#cancelBtn', '#blockDialog');

    await page.locator('.plan-session-btn').first().click();
    await openDialog(page, '.mobile-block--plan', '#planSessionDialog');
    await expectTouchTargets(page, 'sesión del plan', ['[data-plan-session-action="omit"]']);
    await closeDialog(page, '[data-plan-session-action="cancel"]', '#planSessionDialog');

    // Long press on the Monday class opens the action sheet.
    await page.locator('.mobile-day-tab').first().click();
    const classBlock = page.locator('.mobile-block--clase').first();
    await classBlock.scrollIntoViewIfNeeded();
    const box = await classBlock.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.clock.fastForward(650);
    await page.mouse.up();
    await page.waitForSelector('#blockActionsDialog[open]');
    await expectTouchTargets(page, 'acciones', ['[data-block-action="duplicate"]']);
    await page.locator('[data-block-action="move"]').click();
    await expectTouchTargets(page, 'mover de día', ['.action-sheet-day']);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#blockActionsDialog', { state: 'hidden' });

    await openDialog(page, '#profileMenuBtn', '#profileDialog');
    await expectTouchTargets(page, 'perfiles', [
      '#closeProfileDialog', '.profile-select-btn', '.profile-delete-btn', '#newProfileName',
      '#createProfileBtn', '#exportProfileBtn', '#importProfileBtn',
    ]);
    await closeDialog(page, '#closeProfileDialog', '#profileDialog');

    await page.locator('.filters-summary').click();
    await openDialog(page, '#subjectsBtn', '#subjectsDialog');
    await expectTouchTargets(page, 'materias', [
      '#closeSubjectsDialog', '[data-subject-color]', '[data-subject-tag]', '.subject-reset-btn',
    ]);
    await closeDialog(page, '#closeSubjectsDialog', '#subjectsDialog');
    await page.locator('.filters-summary').click();

    await openDialog(page, '#guideBtn', '#guideDialog');
    await expectTouchTargets(page, 'guía', ['#closeGuideDialog']);
    await closeDialog(page, '#closeGuideDialog', '#guideDialog');

    await openDialog(page, '#sharePlanBtn', '#shareDialog');
    await expectTouchTargets(page, 'compartir', [
      '#closeShareDialog', '#shareLinkInput', '[data-share-action="copy"]',
    ]);
    await closeDialog(page, '#closeShareDialog', '#shareDialog');

    // A new empty profile shows the onboarding templates.
    await openDialog(page, '#profileMenuBtn', '#profileDialog');
    await page.locator('#newProfileName').fill('Vacío');
    await page.locator('#createProfileBtn').click();
    await page.waitForSelector('#profileDialog', { state: 'hidden' });
    await expectTouchTargets(page, 'perfil vacío', ['.template-btn', '#emptyAddBtn']);
  });
}

test('móvil: pestañas de días con flechas, foco conservado y tabpanel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);

  const tabs = page.locator('.mobile-day-tab');
  await expect(tabs).toHaveCount(7);
  await expect(page.locator('.mobile-day-tab[tabindex="0"]')).toHaveCount(1);
  await expect(page.locator('.mobile-day-tab[tabindex="-1"]')).toHaveCount(6);
  const dates = await tabs.evaluateAll((els) => els.map((el) => el.dataset.mobileDate));
  const selectedIndex = () =>
    tabs.evaluateAll((els) => els.findIndex((el) => el.getAttribute('aria-selected') === 'true'));

  const expectSelectedAndFocused = async (index) => {
    expect(await selectedIndex()).toBe(index);
    const active = await activeElementInfo(page);
    expect(active.mobileDate).toBe(dates[index]);
    await expect(tabs.nth(index)).toHaveAttribute('tabindex', '0');
  };

  const start = await selectedIndex();
  await tabs.nth(start).focus();
  await page.keyboard.press('ArrowRight');
  await expectSelectedAndFocused((start + 1) % 7);
  await page.keyboard.press('Home');
  await expectSelectedAndFocused(0);
  await page.keyboard.press('ArrowLeft');
  await expectSelectedAndFocused(6);
  await page.keyboard.press('ArrowRight');
  await expectSelectedAndFocused(0);
  await page.keyboard.press('End');
  await expectSelectedAndFocused(6);

  // Enter sobre un día no seleccionado lo selecciona sin perder el foco.
  await tabs.nth(2).focus();
  await page.keyboard.press('Enter');
  await expectSelectedAndFocused(2);

  // Semántica APG: tab ↔ tabpanel.
  const selectedTab = page.locator('.mobile-day-tab[aria-selected="true"]');
  const panelId = await selectedTab.getAttribute('aria-controls');
  const panel = page.locator(`#${panelId}`);
  await expect(panel).toHaveAttribute('role', 'tabpanel');
  await expect(panel).toHaveAttribute('aria-labelledby', await selectedTab.getAttribute('id'));

  // Tab sale de la tira de días (una sola parada por tablist).
  await page.keyboard.press('Tab');
  const afterTab = await activeElementInfo(page);
  expect(afterTab.mobileDate).toBe('');
  expect(afterTab.tag).not.toBe('BODY');
});

test('vistas Semana/2 meses: patrón de pestañas y foco al abrir una semana', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);

  const weekTab = page.locator('#viewWeekBtn');
  const monthsTab = page.locator('#viewMonthsBtn');
  await expect(weekTab).toHaveAttribute('tabindex', '0');
  await expect(monthsTab).toHaveAttribute('tabindex', '-1');
  await expect(page.locator('#calendar')).toHaveAttribute('role', 'tabpanel');
  await expect(page.locator('#calendar')).toHaveAttribute('aria-labelledby', 'viewWeekBtn');

  await weekTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(monthsTab).toBeFocused();
  await expect(monthsTab).toHaveAttribute('aria-selected', 'true');
  await expect(monthsTab).toHaveAttribute('tabindex', '0');
  await expect(weekTab).toHaveAttribute('tabindex', '-1');
  await expect(page.locator('.months-view')).toBeVisible();
  await expect(page.locator('#calendar')).toHaveAttribute('aria-labelledby', 'viewMonthsBtn');
  await expect(page.locator('span.month-routine[aria-label]:not([role])')).toHaveCount(0);
  await page.keyboard.press('Home');
  await expect(weekTab).toBeFocused();
  await expect(weekTab).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(monthsTab).toBeFocused();

  // Enter en un día del mes abre su semana con el foco en ese día.
  const dayButton = page.locator('.month-cell:not(.is-outside) .month-day').nth(20);
  const dateISO = await dayButton.getAttribute('data-date');
  await dayButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.mobile-week')).toBeVisible();
  const active = await activeElementInfo(page);
  expect(active.mobileDate).toBe(dateISO);
  await expect(page.locator(`.mobile-day-tab[data-mobile-date="${dateISO}"]`)).toHaveAttribute('aria-selected', 'true');
});

// The dialog focuses #fTitle on the next frame; wait so key presses land where expected.
async function waitForBlockDialogFocus(page) {
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#fTitle')).toBeFocused();
}

test('guardar o eliminar un bloque devuelve el foco a la agenda, no a BODY', async ({ page }) => {
  // Escritorio: guardar deja el foco en el bloque actualizado.
  await page.setViewportSize({ width: 1280, height: 900 });
  await freshPage(page);
  const classBlock = page.locator('.block--clase').first();
  const blockId = await classBlock.getAttribute('data-block-id');
  await classBlock.focus();
  await page.keyboard.press('Enter');
  await waitForBlockDialogFocus(page);
  await page.locator('#fLocation').fill('Aula 3');
  await page.locator('#fLocation').press('Enter');
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  let active = await activeElementInfo(page);
  expect(active.blockId).toBe(blockId);

  // Escape sigue devolviendo el foco al bloque.
  await page.keyboard.press('Enter');
  await waitForBlockDialogFocus(page);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  active = await activeElementInfo(page);
  expect(active.blockId).toBe(blockId);

  // Móvil: guardar y eliminar desde la agenda.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'networkidle' });
  const mondayTab = page.locator('.mobile-day-tab').first();
  const mondayDate = await mondayTab.getAttribute('data-mobile-date');
  await mondayTab.focus();
  await page.keyboard.press('Enter');
  const mobileBlock = page.locator(`.mobile-block[data-block-id="${blockId}"]`);
  await mobileBlock.focus();
  await page.keyboard.press('Enter');
  await waitForBlockDialogFocus(page);
  await page.locator('#fLocation').fill('Aula 4');
  await page.locator('#saveBtn').focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  active = await activeElementInfo(page);
  expect(active.blockId).toBe(blockId);

  await page.keyboard.press('Enter');
  await waitForBlockDialogFocus(page);
  await page.locator('#deleteBlockBtn').focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  await expect(page.locator(`.mobile-block[data-block-id="${blockId}"]`)).toHaveCount(0);
  active = await activeElementInfo(page);
  expect(active.tag).not.toBe('BODY');
  expect(active.mobileDate).toBe(mondayDate);
});

const projectRing = '3px solid rgb(47, 91, 79)';

// Outline of the element matching a selector, to compare with projectRing.
const focusRing = (page) => (selector) =>
  page.locator(selector).evaluate((el) => {
    const style = getComputedStyle(el);
    return `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`;
  });

test('campos, filtros y enlace de salto usan el anillo de foco opaco del proyecto', async ({ page }) => {
  await freshPage(page);
  const ring = focusRing(page);

  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  expect(await ring('.skip-link')).toBe(projectRing);

  await page.locator('#searchInput').focus();
  expect(await ring('.filter-search')).toBe(projectRing);
  for (const selector of ['#filterType', '#filterSubject', '#subjectsBtn']) {
    await page.locator(selector).focus();
    expect(await ring(selector), selector).toBe(projectRing);
  }

  await page.locator('#addBtn').focus();
  await page.keyboard.press('Enter');
  await waitForBlockDialogFocus(page);
  for (const selector of ['#fTitle', '#fStart', '#fReminder', '#fNotes']) {
    await page.locator(selector).focus();
    expect(await ring(selector), selector).toBe(projectRing);
  }
});

test('campos de hora: todas sus paradas de Tab mantienen el anillo del proyecto', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);
  const focusState = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      const style = getComputedStyle(el);
      return { id: el.id, ring: `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}` };
    });
  const expectRingOnTimeStops = async (id, nextId) => {
    await page.locator(`#${id}`).focus();
    // Hours, minutes, AM/PM in 12-hour locales (e.g. Linux en-US) and the clock button:
    // the number of stops depends on the platform, so walk them until focus leaves.
    let stops = 0;
    let state = await focusState();
    while (state.id === id && stops < 6) {
      stops += 1;
      expect(state, `#${id}, parada ${stops}`).toEqual({ id, ring: '3px solid rgb(47, 91, 79)' });
      await page.keyboard.press('Tab');
      state = await focusState();
    }
    expect(stops, `#${id}: paradas de Tab`).toBeGreaterThanOrEqual(1);
    await expect(page.locator(`#${nextId}`)).toBeFocused();
  };

  await page.keyboard.press('Tab');
  await expectRingOnTimeStops('autoStart', 'autoEnd');

  await page.locator('#addBtn').focus();
  await page.keyboard.press('Enter');
  await waitForBlockDialogFocus(page);
  await expectRingOnTimeStops('fStart', 'fEnd');
});

test('ficha del examen: generar el plan con el teclado y foco visible', async ({ page }) => {
  await freshPage(page);
  const ring = focusRing(page);

  // New exam: the "Generar plan de estudio" switch sits between the daily
  // limit and the reminder; Space and Enter only toggle it, never submit.
  await page.locator('#addExamBtn').focus();
  await page.keyboard.press('Enter');
  await waitForBlockDialogFocus(page);
  await page.locator('#fMaxDaily').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#fStudyPlan')).toBeFocused();
  expect(await ring('#fStudyPlan + .switch-track')).toBe(projectRing);
  await page.keyboard.press('Space');
  await expect(page.locator('#fStudyPlan')).not.toBeChecked();
  await page.keyboard.press('Enter');
  await expect(page.locator('#fStudyPlan')).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(page.locator('#fStudyPlan')).not.toBeChecked();
  await expect(page.locator('#blockDialog')).toHaveAttribute('open', '');
  await expect(page.locator('#formError')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(page.locator('#fReminder')).toBeFocused();
  await page.locator('#fTitle').fill('Examen de Inglés');
  await page.locator('#fDate').fill(isoPlusDays(9));
  await page.locator('#saveBtn').focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  await expect(page.locator('.plan-item')).toHaveCount(0);

  // Its card: the action comes right after the plan settings in tab order.
  await page.locator('.exam-item').focus();
  await page.keyboard.press('Enter');
  await waitForBlockDialogFocus(page);
  await page.locator('#fMaxDaily').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#examPlanBtn')).toBeFocused();
  await expect(page.locator('#examPlanBtn')).toHaveAccessibleName('Generar plan');
  await expect(page.locator('#examPlanBtn')).toHaveAccessibleDescription(
    'Este examen aún no tiene plan de estudio.',
  );
  expect(await ring('#examPlanBtn')).toBe(projectRing);
  await page.keyboard.press('Enter');
  // The card stays open with the new plan, announced by its status region,
  // and focus on its button.
  await expectCardStatus(page, 'Plan de estudio generado.');
  await expect(page.locator('#examPlanBtn')).toHaveText('Regenerar plan');
  await expect(page.locator('#examPlanBtn')).toBeFocused();
  await page.keyboard.press('Escape');
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  await expect(page.locator('.plan-session-btn').first()).toBeVisible();
  // Focus goes back to the exam that opened the card, not to BODY.
  await expect(page.locator('.exam-item')).toBeFocused();
});

test('omitir y restaurar con el teclado no dejan el foco en BODY', async ({ page }) => {
  await freshPage(page);
  await createExamWithPlan(page);

  // Plan card: omitting moves focus to the exam's «Restaurar», restoring to «Editar».
  await page.locator('.plan-session-omit').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#toast')).toContainText('Sesión omitida');
  await expect(page.locator('.plan-restore-btn')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.plan-restore-btn')).toHaveCount(0);
  await expect(page.locator('.plan-edit-btn')).toBeFocused();

  // Calendar: omitting from the session dialog keeps focus in the calendar.
  await page.locator('.block--plan').first().focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#planSessionDialog[open]');
  await page.locator('[data-plan-session-action="omit"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#planSessionDialog', { state: 'hidden' });
  expect(
    await page.evaluate(() => document.querySelector('.calendar-scroll').contains(document.activeElement)),
  ).toBe(true);

  // Automatic suggestions: «Restaurar» hides itself and focus stays in its card,
  // on «Hasta» or, with the reserve off (its fields disabled), on its switch.
  for (const [reserveOn, target] of [[true, '#autoEnd'], [false, '#autoEnabled']]) {
    await page.locator('.block--auto').first().focus();
    await page.keyboard.press('Enter');
    await waitForBlockDialogFocus(page);
    await page.locator('#deleteBlockBtn').focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('#blockDialog', { state: 'hidden' });
    if (!reserveOn) {
      await page.locator('#autoEnabled').uncheck();
      await expect(page.locator('#autoEnd')).toBeDisabled();
    }
    await page.locator('#restoreAutoBtn').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#restoreAutoBtn')).toBeHidden();
    await expect(page.locator(target)).toBeFocused();
    await expect(page.locator(target)).toBeVisible();
  }
});

test('«Se repite»: radios con flechas, Enter/Espacio sin guardar, foco visible, descripción y axe', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await freshPage(page);
  const ring = focusRing(page);

  await page.locator('#addBtn').focus();
  await page.keyboard.press('Enter');
  await waitForBlockDialogFocus(page);
  await page.locator('#fTitle').fill('Tutoría');
  // Tab from the last day reaches the checked option of the group.
  await page.locator('#fDays input[value="7"]').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#fRepeatWeekly')).toBeFocused();
  await expect(page.locator('#fRepeatWeekly')).toBeChecked();
  expect(await ring('#fRepeatWeekly + .type-option-body')).toBe(projectRing);
  await page.keyboard.press('ArrowRight');
  const once = page.getByRole('radio', { name: 'Solo esta semana' });
  await expect(once).toBeFocused();
  await expect(once).toBeChecked();
  await expect(once).toHaveAccessibleDescription(
    '«Solo esta semana» usa la semana que estás viendo (21 – 27 dic 2026).',
  );
  await expect(page.getByRole('group', { name: 'Se repite' })).toBeVisible();
  expect(await ring('#fRepeatOnce + .type-option-body')).toBe(projectRing);

  // Enter and Space only select an option: they never save, validate or close.
  const dialog = page.locator('#blockDialog');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await expect(once).toBeChecked();
  await expect(once).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#fRepeatWeekly')).toBeChecked();
  await page.keyboard.press('Space');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(once).toBeChecked();
  await expect(dialog).toBeVisible();
  // Same for the «Tipo» options: Enter picks the focused type.
  await page.locator('input[name="type"][value="estudio"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('input[name="type"][value="estudio"]')).toBeChecked();
  await expect(dialog).toBeVisible();
  await expect(page.locator('#formError')).toBeHidden();
  expect((await readActiveState(page)).blocks.some((block) => block.title === 'Tutoría')).toBe(false);
  // Only «Guardar» submits.
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  expect((await readActiveState(page)).blocks.find((block) => block.title === 'Tutoría')).toMatchObject({
    type: 'estudio',
    date: '2026-12-22',
  });

  // The edit dialog of the one-off block, in both themes and sizes.
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const block = page.locator(width < 721 ? '.mobile-block' : '.block', { hasText: 'Tutoría' });
      await block.click();
      await page.waitForSelector('#blockDialog[open]');
      await expect(page.locator('#fRepeatOnce')).toBeChecked();
      await expectNoAxe(page, `${colorScheme} ${width}px bloque puntual`);
      await page.locator('#cancelBtn').click();
      await page.waitForSelector('#blockDialog', { state: 'hidden' });
    }
  }
});

// Bounding boxes of an element and of its parts, to check they do not overlap.
function boxesOf(locator, selectors) {
  return locator.evaluate((el, parts) => {
    const box = (node) => {
      const r = node.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    return Object.fromEntries([['self', box(el)], ...parts.map((sel) => [sel, box(el.querySelector(sel))])]);
  }, selectors);
}

const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const inside = (a, outer) =>
  a.left >= outer.left - 0.5 && a.right <= outer.right + 0.5 && a.top >= outer.top - 0.5 && a.bottom <= outer.bottom + 0.5;

test('bloque «Solo esta semana»: señal visible en escritorio y móvil sin tapar título ni hora, axe 0', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await freshPage(page);
  for (const [title, start, end, once] of [
    ['Tutoría', '10:00', '11:00', true],
    ['Clase semanal', '12:00', '13:00', false],
  ]) {
    await page.locator('#addBtn').click();
    await waitForBlockDialogFocus(page);
    await page.locator('#fTitle').fill(title);
    await page.locator('#fStart').fill(start);
    await page.locator('#fEnd').fill(end);
    if (once) await page.locator('#fRepeatOnce').check();
    await page.locator('#saveBtn').click();
    await page.waitForSelector('#blockDialog', { state: 'hidden' });
  }
  await expect(page.locator('.legend')).toContainText('Solo esta semana');

  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const label = `${colorScheme} ${width}px`;
      if (width === 1280) {
        const onceBlock = page.locator('.block', { hasText: 'Tutoría' });
        await expect(onceBlock.locator('.block-once-icon'), label).toBeVisible();
        await expect(page.locator('.block', { hasText: 'Clase semanal' }).locator('.block-once-icon')).toHaveCount(0);
        await expect(onceBlock).toHaveAccessibleName(/solo esta semana/i);
        const boxes = await boxesOf(onceBlock, ['.block-once-icon', '.block-title', '.block-time']);
        expect(overlaps(boxes['.block-once-icon'], boxes['.block-title']), label).toBe(false);
        expect(overlaps(boxes['.block-once-icon'], boxes['.block-time']), label).toBe(false);
        expect(inside(boxes['.block-once-icon'], boxes.self), label).toBe(true);
      } else {
        const onceBlock = page.locator('.mobile-block', { hasText: 'Tutoría' });
        const tag = onceBlock.locator('.mobile-block-tag');
        await expect(tag, label).toHaveText('Solo esta semana');
        await expect(tag).toBeVisible();
        await expect(page.locator('.mobile-block', { hasText: 'Clase semanal' }).locator('.mobile-block-tag')).toHaveCount(0);
        await expect(onceBlock).toHaveAccessibleName(/Solo esta semana/);
        const boxes = await boxesOf(onceBlock, ['.mobile-block-tag', '.mobile-block-title', '.mobile-block-time']);
        expect(overlaps(boxes['.mobile-block-tag'], boxes['.mobile-block-title']), label).toBe(false);
        expect(overlaps(boxes['.mobile-block-tag'], boxes['.mobile-block-time']), label).toBe(false);
        expect(inside(boxes['.mobile-block-tag'], boxes.self), label).toBe(true);
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${label}: scroll horizontal`).toBeLessThanOrEqual(0);
      await expectNoAxe(page, `${label} semana con bloque puntual`);
    }
  }
});

// Whether «Guardar» and «Cancelar» are fully inside the open block dialog.
function actionsFullyVisible(page) {
  return page.evaluate(() => {
    const dialog = document.querySelector('#blockDialog').getBoundingClientRect();
    return ['#saveBtn', '#cancelBtn'].map((selector) => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return r.top >= dialog.top && r.bottom <= dialog.bottom ? 'ok' : `${selector} ${r.top}-${r.bottom} / ${dialog.top}-${dialog.bottom}`;
    });
  });
}

// Tab through the form: no focused control may end up hidden behind the sticky actions.
async function expectFocusNeverUnderActions(page, label) {
  await page.locator('#fTitle').focus();
  for (let step = 0; step < 40; step += 1) {
    const state = await page.evaluate(() => {
      const el = document.activeElement;
      const bar = document.querySelector('.modal-actions').getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { id: el.id || el.className, inBar: Boolean(el.closest('.modal-actions')), bottom: r.bottom, barTop: bar.top };
    });
    if (state.inBar) return;
    expect(state.bottom, `${label}: ${state.id} queda bajo las acciones`).toBeLessThanOrEqual(state.barTop + 1);
    await page.keyboard.press('Tab');
  }
  throw new Error(`${label}: Tab no llega a las acciones`);
}

test('diálogo de bloque: Guardar y Cancelar visibles sin desplazar y el foco nunca queda tapado', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await freshPage(page);

  for (const [width, height] of [[1280, 800], [720, 800], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    const label = `${width}×${height}`;
    for (const mode of ['nuevo', 'editar']) {
      if (mode === 'nuevo') {
        await page.locator(width > 720 ? '#addBtn' : '.mobile-add-btn').click();
      } else {
        // The example class on Monday (its edit dialog also shows «Eliminar»).
        if (width <= 720) await page.locator('.mobile-day-tab').first().click();
        await page.locator(width > 720 ? '.block--clase' : '.mobile-block--clase').first().click();
      }
      await waitForBlockDialogFocus(page);
      expect(await actionsFullyVisible(page), `${label} ${mode}`).toEqual(['ok', 'ok']);
      await expectFocusNeverUnderActions(page, `${label} ${mode}`);
      await page.locator('#cancelBtn').click();
      await page.waitForSelector('#blockDialog', { state: 'hidden' });
    }
  }
});

test('validación: el aviso de error se ve sin quedar tapado y el foco sigue en el campo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await freshPage(page);
  const cases = [
    { name: 'sin título', field: '#fTitle', message: 'El título es obligatorio.' },
    { name: 'sin días', field: '#fDays input[value="1"]', message: 'Selecciona al menos un día.' },
  ];
  for (const [width, height] of [[1280, 800], [720, 800], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    for (const { name, field, message } of cases) {
      const label = `${width}×${height} ${name}`;
      await page.locator(width > 720 ? '#addBtn' : '.mobile-add-btn').click();
      await waitForBlockDialogFocus(page);
      if (name === 'sin días') {
        await page.locator('#fTitle').fill('Tutoría');
        for (const box of await page.locator('#fDays input:checked').all()) await box.uncheck();
      }
      await page.locator('#saveBtn').click();

      const error = page.locator('#formError');
      await expect(error, label).toHaveText(message);
      const placement = await error.evaluate((el) => {
        const dialog = document.querySelector('#blockDialog').getBoundingClientRect();
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { inDialog: r.top >= dialog.top && r.bottom <= dialog.bottom, onTop: el.contains(hit) };
      });
      expect(placement, label).toEqual({ inDialog: true, onTop: true });

      // Focus and the invalid state stay on the field, which is not covered either.
      await expect(page.locator(field), label).toBeFocused();
      if (name === 'sin título') await expect(page.locator('#fTitle')).toHaveAttribute('aria-invalid', 'true');
      else await expect(page.locator('#fDays')).toHaveClass(/is-invalid/);
      const fieldClear = await page.locator(field).evaluate((el) => {
        const bar = document.querySelector('.modal-actions').getBoundingClientRect();
        const dialog = document.querySelector('#blockDialog').getBoundingClientRect();
        const r = el.getBoundingClientRect();
        return r.top >= dialog.top && r.bottom <= bar.top + 1;
      });
      expect(fieldClear, `${label}: campo tapado`).toBe(true);
      await expect(page.locator('#blockDialog')).toBeVisible();

      await page.locator('#cancelBtn').click();
      await page.waitForSelector('#blockDialog', { state: 'hidden' });
    }
  }
});

test('validación con Enter en el campo ya enfocado: el campo no queda tapado por el aviso', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await freshPage(page);
  const cases = [
    {
      name: 'horas del examen',
      opener: '#addExamBtn',
      prepare: async () => {
        await page.locator('#fTitle').fill('Examen de Química');
        await page.locator('#fDate').fill(isoPlusDays(9));
      },
      field: '#fStudyHours',
      value: '99',
      message: 'Las horas de estudio deben estar entre 0,5 y 40.',
    },
    {
      name: 'fin antes del inicio',
      opener: null,
      prepare: async () => {
        await page.locator('#fTitle').fill('Tutoría');
        await page.locator('#fStart').fill('16:00');
      },
      field: '#fEnd',
      value: '15:00',
      message: 'La hora de fin debe ser posterior a la de inicio.',
    },
  ];
  for (const [width, height] of [[1280, 800], [720, 800], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    for (const { name, opener, prepare, field, value, message } of cases) {
      const label = `${width}×${height} ${name}`;
      await page.locator(opener || (width > 720 ? '#addBtn' : '.mobile-add-btn')).click();
      await waitForBlockDialogFocus(page);
      await prepare();
      // The field already has focus when the notice appears (no focus change).
      await page.locator(field).fill(value);
      await page.keyboard.press('Enter');

      await expect(page.locator('#formError'), label).toHaveText(message);
      await expect(page.locator(field), label).toBeFocused();
      await expect(page.locator(field)).toHaveAttribute('aria-invalid', 'true');
      const layout = await page.locator(field).evaluate((el) => {
        const dialog = document.querySelector('#blockDialog').getBoundingClientRect();
        const bar = document.querySelector('.modal-actions').getBoundingClientRect();
        const notice = document.querySelector('#formError').getBoundingClientRect();
        const hit = document.elementFromPoint(notice.left + notice.width / 2, notice.top + notice.height / 2);
        const r = el.getBoundingClientRect();
        return {
          fieldBelowBar: r.bottom > bar.top + 1 ? `${r.bottom} > ${bar.top}` : false,
          fieldInDialog: r.top >= dialog.top,
          noticeVisible: notice.top >= dialog.top && notice.bottom <= dialog.bottom
            && document.querySelector('#formError').contains(hit),
        };
      });
      expect(layout, label).toEqual({ fieldBelowBar: false, fieldInDialog: true, noticeVisible: true });

      await page.locator('#cancelBtn').click();
      await page.waitForSelector('#blockDialog', { state: 'hidden' });
    }
  }
});
