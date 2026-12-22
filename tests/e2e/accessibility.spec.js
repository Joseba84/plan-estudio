import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function isoPlusDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function freshPage(page) {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
}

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

async function expectNoAxeViolations(page, label) {
  for (const view of ['week', 'twoMonths']) {
    if (view === 'twoMonths') {
      await page.locator('#viewMonthsBtn').click();
      await expect(page.locator('.months-view')).toBeVisible();
    }
    const results = await new AxeBuilder({ page }).analyze();
    const summary = results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      targets: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
    }));
    expect(summary, `${label} ${view}`).toEqual([]);
  }
}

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

    // Con un examen: lista de exámenes, plan de estudio y sesiones en ambas vistas.
    await createExamWithPlan(page);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.reload({ waitUntil: 'networkidle' });
      await expectNoAxeViolations(page, `${colorScheme} ${width}px con examen`);
    }
  });
}

test('móvil: objetivos táctiles de al menos 44×44 px y sin scroll horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);
  await createExamWithPlan(page);

  for (const width of [320, 360, 390, 412, 720]) {
    await page.setViewportSize({ width, height: 740 });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('.mobile-day-tab')).toHaveCount(7);

    const measure = (selectors) =>
      page.evaluate((list) => {
        const tooSmall = [];
        let measured = 0;
        for (const selector of list) {
          for (const el of document.querySelectorAll(selector)) {
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 && rect.height === 0) continue;
            measured += 1;
            if (rect.width < 44 || rect.height < 44) {
              tooSmall.push(`${selector} ${Math.round(rect.width * 10) / 10}×${Math.round(rect.height * 10) / 10}`);
            }
          }
        }
        return { measured, tooSmall };
      }, selectors);

    const controls = await measure([
      '.mobile-day-tab',
      '#autoDays input',
      '.plan-session-omit',
      '.plan-edit-btn',
      '.footer-actions .link-btn',
    ]);
    expect(controls.tooSmall, `${width}px`).toEqual([]);
    expect(controls.measured).toBeGreaterThanOrEqual(7 + 7 + 2 + 4);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `scroll horizontal a ${width}px`).toBeLessThanOrEqual(0);

    await page.locator('.mobile-add-btn').click();
    await page.waitForSelector('#blockDialog[open]');
    const dialog = await measure(['#fDays input']);
    expect(dialog.tooSmall, `diálogo ${width}px`).toEqual([]);
    expect(dialog.measured).toBe(7);
    const dialogOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(dialogOverflow).toBeLessThanOrEqual(0);
    await page.locator('#cancelBtn').click();
    await page.waitForSelector('#blockDialog', { state: 'hidden' });
  }
});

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
