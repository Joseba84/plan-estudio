import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { decodeSharePayload } from '../../sharing.js';
import { contrastRatio } from '../../logic.js';
import {
  expectCardStatus,
  freshPage,
  futureWeekdayISO,
  isoPlusDays,
  readActiveState,
} from './helpers.js';

async function setFormDays(page, days) {
  const boxes = page.locator('#fDays input[type="checkbox"]');
  const count = await boxes.count();
  for (let i = 0; i < count; i += 1) {
    const box = boxes.nth(i);
    const value = Number(await box.getAttribute('value'));
    if (days.includes(value)) await box.check();
    else await box.uncheck();
  }
}

async function createActivity(page, { title, days, start = '10:00', end = '11:00', reminder = '', subject = '', location = '' }) {
  await page.locator('#addBtn').click();
  await page.waitForSelector('#blockDialog[open]');
  await page.locator('#fTitle').fill(title);
  if (subject) await page.locator('#fSubject').fill(subject);
  await page.locator('input[name="type"][value="actividad"]').check();
  await setFormDays(page, days);
  await page.locator('#fStart').fill(start);
  await page.locator('#fEnd').fill(end);
  if (location) await page.locator('#fLocation').fill(location);
  if (reminder) await page.locator('#fReminder').selectOption(reminder);
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
}

test('examen inteligente con franja, límite diario y repaso final', async ({ page }) => {
  await freshPage(page);
  await page.locator('#autoEnabled').uncheck();
  const examDate = futureWeekdayISO(3, 6);
  await page.locator('#addExamBtn').click();
  await page.waitForSelector('#blockDialog[open]');
  await page.locator('#fTitle').fill('Examen de Física');
  await page.locator('#fSubject').fill('Física');
  await page.locator('#fStart').fill('09:00');
  await page.locator('#fEnd').fill('10:30');
  await page.locator('#fDate').fill(examDate);
  await page.locator('#fStudyHours').fill('2');
  await page.locator('#fStudyWindowStart').fill('16:00');
  await page.locator('#fStudyWindowEnd').fill('18:00');
  await page.locator('#fMaxDaily').selectOption('60');
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });

  await expect(page.locator('.plan-item')).toHaveCount(1);
  const summary = page.locator('#planList .plan-summary');
  await expect(summary).toContainText('2 h objetivo');
  await expect(summary).toContainText('franja 16:00–18:00');
  await expect(summary).toContainText('máx. 1 h/día');
  const sessions = page.locator('#planList .plan-session-btn');
  await expect(sessions).toHaveCount(3);
  await expect(page.locator('#planList .plan-session-btn').last()).toBeVisible();
  const sessionsText = await page.locator('#planList .plan-sessions').innerText();
  expect(sessionsText).toContain('16:00');
  const state = await readActiveState(page);
  const exam = state.blocks.find((block) => block.type === 'examen');
  expect(exam.studyWindowStart).toBe('16:00');
  expect(exam.studyWindowEnd).toBe('18:00');
  expect(exam.maxDailyMinutes).toBe(60);
  expect(exam.studyHours).toBe(2);
  const planSessionTexts = await page.locator('.block--plan').allInnerTexts();
  expect(planSessionTexts.some((text) => text.includes('Repaso final'))).toBe(true);

  await page.reload({ waitUntil: 'networkidle' });
  await expect(summary).toContainText('franja 16:00–18:00');
  await expect(sessions).toHaveCount(3);
});

test('evento multidía: editar y eliminar todos los días a la vez', async ({ page }) => {
  await freshPage(page);
  await createActivity(page, {
    title: 'Entrenamiento',
    days: [2, 4, 6],
    location: 'Gimnasio',
    reminder: '15',
  });
  await expect(page.locator('.block--actividad')).toHaveCount(3);
  let state = await readActiveState(page);
  const activities = state.blocks.filter((block) => block.type === 'actividad');
  expect(activities).toHaveLength(3);
  expect(new Set(activities.map((block) => block.seriesId)).size).toBe(1);
  expect(activities[0].seriesId).toBeTruthy();
  expect(activities[0].reminderMinutes).toBe(15);

  // Editar un día aplicando a todo el evento
  await page.locator('.day-col[data-day="4"] .block--actividad').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#seriesOptions')).toBeVisible();
  await expect(page.locator('#seriesOptionsHint')).toContainText('3 días');
  await page.locator('#applySeriesCheckbox').check();
  const checkedDays = await page
    .locator('#fDays input:checked')
    .evaluateAll((inputs) => inputs.map((input) => Number(input.value)).sort((a, b) => a - b));
  expect(checkedDays).toEqual([2, 4, 6]);
  await page.locator('#fLocation').fill('Pista');
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  state = await readActiveState(page);
  const updated = state.blocks.filter((block) => block.type === 'actividad');
  expect(updated).toHaveLength(3);
  expect(updated.every((block) => block.location === 'Pista')).toBe(true);
  expect(updated.some((block) => block.title === 'Entrenamiento')).toBe(true);
  expect(updated.every((block) => block.reminderMinutes === 15)).toBe(true);

  // Quitar un día a todo el evento
  await page.locator('.day-col[data-day="2"] .block--actividad').click();
  await page.waitForSelector('#blockDialog[open]');
  await page.locator('#applySeriesCheckbox').check();
  await page.locator('#fDays input[value="4"]').uncheck();
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  state = await readActiveState(page);
  expect(state.blocks.filter((block) => block.type === 'actividad').map((block) => block.day).sort()).toEqual([2, 6]);

  // Eliminar todos los días del evento
  await page.locator('.day-col[data-day="2"] .block--actividad').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#seriesOptions')).toBeVisible();
  await page.locator('#applySeriesCheckbox').check();
  await page.locator('#deleteBlockBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  await expect(page.locator('.block--actividad')).toHaveCount(0);
  state = await readActiveState(page);
  expect(state.blocks.filter((block) => block.type === 'actividad')).toHaveLength(0);
});

test('recordatorios locales programados con notificación', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await page.clock.install({ time: new Date('2026-12-22T09:48:00+01:00') });
  await page.addInitScript(() => {
    window.__notifications = [];
    if (typeof window.Notification === 'undefined') {
      window.Notification = class {
        static permission = 'granted';
        static requestPermission = async () => 'granted';
      };
    } else {
      Object.defineProperty(window.Notification, 'permission', {
        configurable: true,
        get: () => 'granted',
      });
      window.Notification.requestPermission = async () => 'granted';
    }
    if (window.ServiceWorkerRegistration) {
      ServiceWorkerRegistration.prototype.showNotification = async function (title, options) {
        window.__notifications.push({ title, options });
      };
    }
  });
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#notificationBtn')).toContainText('Avisos activados');

  await createActivity(page, {
    title: 'Entrenamiento',
    days: [2],
    start: '10:00',
    end: '11:00',
    location: 'Gimnasio',
    reminder: '5',
  });

  await page.clock.fastForward(600);
  await page.clock.fastForward(7 * 60 * 1000);
  await page.waitForFunction(() => window.__notifications.length > 0);
  const notifications = await page.evaluate(() => window.__notifications);
  expect(notifications[0].title).toContain('Actividad: Entrenamiento');
  expect(notifications[0].options.body).toContain('Empieza en 5 min');
  expect(notifications[0].options.body).toContain('Gimnasio');
});

test('copia de seguridad JSON: exportar e importar como perfil nuevo', async ({ page }) => {
  await freshPage(page);
  await page.locator('#autoSubject').fill('Química');
  await page.waitForFunction(() => document.querySelector('.block--auto .block-title')?.textContent === 'Estudiar Química');
  await createActivity(page, { title: 'Entrenamiento', days: [2, 6], subject: 'Deporte' });

  await page.locator('#profileMenuBtn').click();
  await page.waitForSelector('#profileDialog[open]');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#exportProfileBtn').click(),
  ]);
  expect(download.suggestedFilename()).toContain('plan-estudio-');
  const filePath = await download.path();
  const backup = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  expect(backup.app).toBe('plan-estudio');
  expect(backup.profileName).toBe('Mi plan');
  expect(backup.plan.blocks.length).toBe(3);
  expect(backup.plan.autoStudy.subject).toBe('Química');

  await page.locator('#newProfileName').fill('Copia');
  await page.locator('#createProfileBtn').click();
  await page.waitForSelector('#profileDialog', { state: 'hidden' });
  await expect(page.locator('#emptyOnboarding')).toBeVisible();
  await expect(page.locator('.block')).toHaveCount(0);

  await page.locator('#profileMenuBtn').click();
  await page.waitForSelector('#profileDialog[open]');
  await page.setInputFiles('#importProfileInput', filePath);
  await page.waitForSelector('#shareDialog[open]');
  await expect(page.locator('#shareDialogTitle')).toContainText('Te han compartido un plan');
  await page.locator('[data-share-action="import-new"]').click();
  await page.waitForSelector('#shareDialog', { state: 'hidden' });
  await expect(page.locator('#profileName')).toHaveText('Mi plan (2)');
  await expect(page.locator('#autoSubject')).toHaveValue('Química');
  const importedState = await readActiveState(page);
  expect(importedState.blocks.filter((block) => block.type === 'actividad')).toHaveLength(2);

  // Archivo inválido
  await page.locator('#profileMenuBtn').click();
  await page.waitForSelector('#profileDialog[open]');
  await page.setInputFiles('#importProfileInput', {
    name: 'mal.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{no-es-json'),
  });
  await expect(page.locator('#toast')).toContainText('copia de seguridad no es válido');
  await page.locator('#closeProfileDialog').click();
});

test('buscador, filtros, estilos de materia y tema oscuro', async ({ page }) => {
  await freshPage(page);
  await createActivity(page, {
    title: 'Entrenamiento',
    days: [2, 6],
    subject: 'Deporte',
    location: 'Gimnasio',
  });
  await expect(page.locator('.block--actividad')).toHaveCount(2);

  // Búsqueda por texto
  await page.locator('#searchInput').fill('Deporte');
  await expect(page.locator('.block--actividad')).toHaveCount(2);
  await expect(page.locator('.block--auto')).toHaveCount(0);
  await expect(page.locator('#clearFiltersBtn')).toBeVisible();
  await page.locator('#searchInput').fill('sin-resultados');
  await expect(page.locator('.block')).toHaveCount(0);
  await expect(page.locator('.day-empty').first()).toContainText('Sin resultados');
  await page.locator('#clearFiltersBtn').click();
  await expect(page.locator('.block')).toHaveCount(9);

  // Filtro por materia
  const subjectOptions = await page.locator('#filterSubject option').allTextContents();
  expect(subjectOptions).toEqual(expect.arrayContaining(['Todas las materias', 'Física', 'Deporte']));
  await page.locator('#filterSubject').selectOption('Deporte');
  await expect(page.locator('.block--actividad')).toHaveCount(2);
  await expect(page.locator('.block--auto')).toHaveCount(0);
  await page.locator('#clearFiltersBtn').click();

  // Estilos por materia
  await page.locator('#subjectsBtn').click();
  await page.waitForSelector('#subjectsDialog[open]');
  await page.locator('[data-subject-color="Deporte"]').evaluate((el) => {
    el.value = '#ff5500';
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.locator('[data-subject-tag="Deporte"]').fill('Sport');
  await page.locator('[data-subject-tag="Deporte"]').press('Tab');
  await page.locator('#closeSubjectsDialog').click();
  await page.waitForSelector('#subjectsDialog', { state: 'hidden' });
  const styledState = await readActiveState(page);
  expect(styledState.subjectStyles.Deporte).toEqual({ color: '#ff5500', tag: 'Sport' });
  await expect(page.locator('.block--actividad').first()).toContainText('Sport · Deporte');
  const customStyle = await page
    .locator('.block--actividad')
    .first()
    .evaluate((el) => {
      const styles = getComputedStyle(el);
      return {
        hasSubject: el.hasAttribute('data-subject'),
        ink: styles.getPropertyValue('--block-color').trim(),
        bg: styles.getPropertyValue('--block-bg').trim(),
      };
    });
  expect(customStyle.hasSubject).toBe(true);
  expect(customStyle.ink).not.toBe('#ff5500');
  expect(contrastRatio(customStyle.ink, customStyle.bg)).toBeGreaterThanOrEqual(4.5);

  // Tema oscuro persistente (paleta negro/azul)
  await page.locator('#themeToggleBtn').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const customStyleDark = await page
    .locator('.block--actividad')
    .first()
    .evaluate((el) => {
      const styles = getComputedStyle(el);
      return {
        ink: styles.getPropertyValue('--block-color').trim(),
        bg: styles.getPropertyValue('--block-bg').trim(),
      };
    });
  expect(customStyleDark.ink).not.toBe(customStyle.ink);
  expect(contrastRatio(customStyleDark.ink, customStyleDark.bg)).toBeGreaterThanOrEqual(4.5);
  const darkVars = await page.evaluate(() => {
    const styles = getComputedStyle(document.documentElement);
    return {
      bg: styles.getPropertyValue('--bg').trim(),
      primary: styles.getPropertyValue('--primary').trim(),
      surface: styles.getPropertyValue('--surface').trim(),
      estudio: styles.getPropertyValue('--type-estudio').trim(),
    };
  });
  expect(darkVars).toEqual({
    bg: '#05070c',
    primary: '#5b9dff',
    surface: '#0d111a',
    estudio: '#7fe0a7',
  });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // En móvil, el día seleccionado debe conservar el fondo azul visible.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.mobile-week')).toBeVisible();
  const selectedDayBg = await page
    .locator('.mobile-day-tab.is-selected')
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(selectedDayBg).toBe('rgb(91, 157, 255)');
  const autoCheckedBg = await page
    .locator('#autoDays input:checked + span')
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(autoCheckedBg).toBe('rgb(91, 157, 255)');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator('#themeToggleBtn').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('arrastrar y redimensionar bloques en escritorio', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1050 });
  await freshPage(page);
  const block = page.locator('.block--clase').first();
  const blockBox = await block.boundingBox();
  const targetCol = page.locator('.day-col[data-day="3"]');
  // Derive drop points from the rendered hour scale so the drag keeps working
  // with taller text, zoom or Linux font metrics instead of assuming 60 px/h.
  const columnTimePoint = async (minutes) => {
    const colBox = await targetCol.boundingBox();
    const { startHour, hourHeight } = await page.evaluate(() => {
      const firstLabel = document.querySelector('.time-gutter .time-label');
      return {
        startHour: Number((firstLabel?.textContent || '08:00').split(':')[0]),
        hourHeight: parseFloat(
          getComputedStyle(document.querySelector('#calendar')).getPropertyValue('--hour-height'),
        ),
      };
    });
    return {
      x: colBox.x + colBox.width / 2,
      y: colBox.y + ((minutes / 60 - startHour) * hourHeight),
    };
  };

  await page.mouse.move(blockBox.x + blockBox.width / 2, blockBox.y + blockBox.height / 2);
  await page.mouse.down();
  const dropPoint = await columnTimePoint(10 * 60);
  await page.mouse.move(dropPoint.x, dropPoint.y, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('#blockDialog')).not.toBeVisible();

  let state = await readActiveState(page);
  let moved = state.blocks.find((item) => item.title === 'Clase particular');
  expect(moved.day).toBe(3);
  expect(moved.start).toBe('10:00');
  expect(moved.end).toBe('11:30');
  // A toast that animates layout properties would move the grid under the
  // pointer between showing the notice and resizing the block.
  const toastTransition = await page
    .locator('#toast')
    .evaluate((el) => getComputedStyle(el).transitionProperty);
  expect(toastTransition).not.toMatch(/margin|padding|height/);

  const movedBlock = page.locator('.day-col[data-day="3"] .block--clase');
  const handleBox = await movedBlock.locator('.block-resize-handle').boundingBox();
  const resizePoint = await columnTimePoint(12 * 60);
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(handleBox.x + handleBox.width / 2, resizePoint.y, { steps: 5 });
  await page.mouse.up();
  state = await readActiveState(page);
  moved = state.blocks.find((item) => item.title === 'Clase particular');
  expect(moved.end).toBe('12:00');
});

test('móvil: onboarding con plantillas y acciones por pulsación larga', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);

  // Perfil nuevo vacío + plantilla
  await page.locator('#profileMenuBtn').click();
  await page.locator('#newProfileName').fill('Nuevo');
  await page.locator('#createProfileBtn').click();
  await page.waitForSelector('#profileDialog', { state: 'hidden' });
  await expect(page.locator('#emptyOnboarding')).toBeVisible();
  await page.locator('[data-template="entrenamiento"]').click();
  await expect(page.locator('#emptyOnboarding')).toBeHidden();
  await expect(page.locator('#autoEnabled')).toBeChecked();
  await page.locator('.mobile-day-tab').nth(1).click(); // martes: estudio de Física

  // Pulsación larga para duplicar
  const manualBlock = page
    .locator('.mobile-block--estudio:not(.mobile-block--auto):not(.mobile-block--plan)')
    .first();
  await expect(manualBlock).toBeVisible();
  await manualBlock.scrollIntoViewIfNeeded();
  const box = await manualBlock.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.clock.fastForward(650);
  await page.mouse.up();
  await page.waitForSelector('#blockActionsDialog[open]');
  await expect(page.locator('#blockActionsTitle')).toContainText('Estudio de Física');
  await page.locator('[data-block-action="duplicate"]').click();
  await page.waitForSelector('#blockActionsDialog', { state: 'hidden' });
  let state = await readActiveState(page);
  const copy = state.blocks.find((item) => item.title.includes('(copia)'));
  expect(copy).toBeTruthy();
  expect(copy.day).toBe(3);

  // Pulsación larga para mover de día
  const copiedBlock = page
    .locator('.mobile-block--estudio:not(.mobile-block--auto):not(.mobile-block--plan)')
    .first();
  await copiedBlock.scrollIntoViewIfNeeded();
  const copyBox = await copiedBlock.boundingBox();
  await page.mouse.move(copyBox.x + copyBox.width / 2, copyBox.y + copyBox.height / 2);
  await page.mouse.down();
  await page.clock.fastForward(650);
  await page.mouse.up();
  await page.waitForSelector('#blockActionsDialog[open]');
  await page.locator('[data-block-action="move"]').click();
  await page.locator('[data-move-day="5"]').click();
  await page.waitForSelector('#blockActionsDialog', { state: 'hidden' });
  state = await readActiveState(page);
  expect(state.blocks.find((item) => item.title.includes('(copia)')).day).toBe(5);

  // Pulsación larga para eliminar
  const movedBlock = page
    .locator('.mobile-block--estudio:not(.mobile-block--auto):not(.mobile-block--plan)')
    .first();
  await movedBlock.scrollIntoViewIfNeeded();
  const movedBox = await movedBlock.boundingBox();
  await page.mouse.move(movedBox.x + movedBox.width / 2, movedBox.y + movedBox.height / 2);
  await page.mouse.down();
  await page.clock.fastForward(650);
  await page.mouse.up();
  await page.waitForSelector('#blockActionsDialog[open]');
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('[data-block-action="delete"]').click();
  await page.waitForSelector('#blockActionsDialog', { state: 'hidden' });
  await expect
    .poll(async () => (await readActiveState(page)).blocks.some((item) => item.title.includes('(copia)')))
    .toBe(false);
});

test('compartir enlace e importar como perfil nuevo', async ({ page, browser }) => {
  await freshPage(page);
  await page.locator('#autoSubject').fill('Química');
  await page.waitForFunction(() => document.querySelector('.block--auto .block-title')?.textContent === 'Estudiar Química');
  await page.locator('#sharePlanBtn').click();
  await page.waitForSelector('#shareDialog[open]');
  const shareUrl = await page.locator('#shareLinkInput').inputValue();
  expect(shareUrl).toContain('#plan=');
  const payload = new URL(shareUrl).hash.slice('#plan='.length);
  const decoded = await decodeSharePayload(payload);
  expect(decoded.profileName).toBe('Mi plan');
  expect(decoded.state.autoStudy.subject).toBe('Química');

  const recipientContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: 'es-ES',
  });
  const recipient = await recipientContext.newPage();
  await recipient.goto(shareUrl, { waitUntil: 'networkidle' });
  await recipient.waitForSelector('#shareDialog[open]');
  await expect(recipient.locator('#shareDialogTitle')).toContainText('Te han compartido un plan');
  await recipient.locator('[data-share-action="import-new"]').click();
  await recipient.waitForSelector('#shareDialog', { state: 'hidden' });
  await expect(recipient.locator('#profileName')).toHaveText('Mi plan (2)');
  await expect(recipient.locator('#autoSubject')).toHaveValue('Química');
  await recipientContext.close();
});

test('modo app: oculta la sección y el enlace para instalar', async ({ page, browser }) => {
  await page.goto('./');
  await expect(page.locator('#descargar-app')).toBeVisible();
  await expect(page.locator('#footerInstallLink')).toBeVisible();

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    Object.defineProperty(window.navigator, 'standalone', {
      configurable: true,
      get: () => true,
    });
  });
  const appPage = await context.newPage();
  await appPage.goto(new URL('./', page.url()).href, { waitUntil: 'networkidle' });
  await expect(appPage.locator('html')).toHaveClass(/is-standalone/);
  await expect(appPage.locator('#descargar-app')).toBeHidden();
  await expect(appPage.locator('#footerInstallLink')).toBeHidden();
  await expect(appPage.locator('#installAndroidBtn')).toBeHidden();
  await context.close();
});

test('sugerencias automáticas y de examen se pueden omitir y restaurar', async ({ page }) => {
  await freshPage(page);
  await expect(page.locator('.block--auto')).toHaveCount(6);

  // Omitir una sugerencia de reserva automática
  await page.locator('.block--auto').first().click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#deleteBlockBtn')).toBeVisible();
  await expect(page.locator('#deleteBlockBtnLabel')).toHaveText('Eliminar sugerencia');
  await page.locator('#deleteBlockBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  await expect(page.locator('.block--auto')).toHaveCount(5);
  let state = await readActiveState(page);
  expect(state.skippedAutoDates).toHaveLength(1);
  await expect(page.locator('#restoreAutoBtn')).toBeVisible();
  await expect(page.locator('#restoreAutoBtn')).toContainText('Restaurar 1 sugerencia eliminada');
  await page.locator('#restoreAutoBtn').click();
  await expect(page.locator('.block--auto')).toHaveCount(6);
  state = await readActiveState(page);
  expect(state.skippedAutoDates).toEqual([]);
  await expect(page.locator('#restoreAutoBtn')).toBeHidden();

  // Crear examen con plan de estudio
  const examDate = futureWeekdayISO(3, 8);
  await page.locator('#addExamBtn').click();
  await page.waitForSelector('#blockDialog[open]');
  await page.locator('#fTitle').fill('Examen de Filosofía');
  await page.locator('#fSubject').fill('Filosofía');
  await page.locator('#fStart').fill('09:00');
  await page.locator('#fEnd').fill('10:30');
  await page.locator('#fDate').fill(examDate);
  await page.locator('#fStudyHours').fill('2');
  await page.locator('#fStudyWindowStart').fill('09:00');
  await page.locator('#fStudyWindowEnd').fill('11:00');
  await page.locator('#fMaxDaily').selectOption('60');
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });

  await expect(page.locator('.plan-session-btn')).toHaveCount(3);
  expect(await page.locator('.block--plan').count()).toBeGreaterThan(0);
  const visiblePlanBlocks = await page.locator('.block--plan').count();

  // Omitir desde el bloque del calendario
  await page.locator('.block--plan').first().click();
  await page.waitForSelector('#planSessionDialog[open]');
  await expect(page.locator('#planSessionTitle')).toContainText('Estudiar Filosofía');
  await page.locator('[data-plan-session-action="omit"]').click();
  await page.waitForSelector('#planSessionDialog', { state: 'hidden' });
  await expect(page.locator('.plan-session-btn')).toHaveCount(2);
  state = await readActiveState(page);
  expect(state.skippedPlanSessions).toHaveLength(1);

  // Omitir desde la tarjeta Plan de estudio
  await page.locator('.plan-session-omit').first().click();
  await expect(page.locator('.plan-session-btn')).toHaveCount(1);
  state = await readActiveState(page);
  expect(state.skippedPlanSessions).toHaveLength(2);
  await expect(page.locator('.plan-restore-btn')).toContainText('Restaurar 2 sesiones omitidas');

  // Restaurar todas las sesiones omitidas del examen
  await page.locator('.plan-restore-btn').click();
  await expect(page.locator('.plan-session-btn')).toHaveCount(3);
  await expect(page.locator('.block--plan')).toHaveCount(visiblePlanBlocks);
  state = await readActiveState(page);
  expect(state.skippedPlanSessions).toEqual([]);
  await expect(page.locator('.plan-restore-btn')).toHaveCount(0);

  // Abrir diálogo y editar examen desde la sesión sugerida
  await page.locator('.block--plan').first().click();
  await page.waitForSelector('#planSessionDialog[open]');
  await page.locator('[data-plan-session-action="edit"]').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#fTitle')).toHaveValue('Examen de Filosofía');
  await page.locator('#cancelBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
});

async function fillExamPlan(page, { title, subject, date }) {
  await page.locator('#fTitle').fill(title);
  await page.locator('#fSubject').fill(subject);
  await page.locator('#fStart').fill('09:00');
  await page.locator('#fEnd').fill('10:30');
  await page.locator('#fDate').fill(date);
  await page.locator('#fStudyHours').fill('2');
  await page.locator('#fStudyWindowStart').fill('09:00');
  await page.locator('#fStudyWindowEnd').fill('16:00');
  await page.locator('#fMaxDaily').selectOption('60');
}

async function editExamFromPlan(page, changes) {
  await page.locator('.plan-edit-btn').click();
  await page.waitForSelector('#blockDialog[open]');
  for (const [selector, value] of Object.entries(changes)) {
    await page.locator(selector).fill(value);
  }
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
}

async function omitFirstPlanSession(page) {
  await page.locator('.plan-session-omit').first().click();
  await expect(page.locator('.plan-restore-btn')).toContainText('Restaurar 1 sesión omitida');
  expect((await readActiveState(page)).skippedPlanSessions).toHaveLength(1);
}

async function addExam(page, exam, { studyPlan = true } = {}) {
  await page.locator('#addExamBtn').click();
  await page.waitForSelector('#blockDialog[open]');
  await fillExamPlan(page, exam);
  if (!studyPlan) await page.locator('#fStudyPlan').uncheck();
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
}

// Fresh profile without auto study and one exam plan with an omitted session.
async function startWithOmittedSession(page) {
  await freshPage(page);
  await page.locator('#autoEnabled').uncheck();
  await addExam(page, { title: 'Examen de Química', subject: 'Química', date: isoPlusDays(10) });
  await omitFirstPlanSession(page);
}

test('examen: reprogramarlo o eliminarlo limpia sus sesiones omitidas', async ({ page }) => {
  await startWithOmittedSession(page);

  // Cambiar solo el título conserva la sesión omitida.
  await editExamFromPlan(page, { '#fTitle': 'Examen final de Química' });
  expect((await readActiveState(page)).skippedPlanSessions).toHaveLength(1);
  await expect(page.locator('.plan-restore-btn')).toContainText('Restaurar 1 sesión omitida');

  // Cambiar la franja de estudio deja la clave obsoleta: se limpia.
  await editExamFromPlan(page, { '#fStudyWindowStart': '10:00' });
  expect((await readActiveState(page)).skippedPlanSessions).toEqual([]);
  await expect(page.locator('.plan-restore-btn')).toHaveCount(0);

  // Cambiar la fecha también.
  await omitFirstPlanSession(page);
  await editExamFromPlan(page, { '#fDate': isoPlusDays(12) });
  expect((await readActiveState(page)).skippedPlanSessions).toEqual([]);
  await expect(page.locator('.plan-restore-btn')).toHaveCount(0);

  // Eliminar el examen no deja claves huérfanas.
  await omitFirstPlanSession(page);
  await page.locator('.plan-edit-btn').click();
  await page.waitForSelector('#blockDialog[open]');
  await page.locator('#deleteBlockBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  const state = await readActiveState(page);
  expect(state.blocks.some((block) => block.type === 'examen')).toBe(false);
  expect(state.skippedPlanSessions).toEqual([]);
});

test('sesiones omitidas: cambiar otro bloque no deja «Restaurar» huérfano', async ({ page }) => {
  await startWithOmittedSession(page);
  const [key] = (await readActiveState(page)).skippedPlanSessions;
  const date = key.split('|')[1];

  // An activity over that day's whole study window moves the session elsewhere.
  const jsDay = new Date(`${date}T00:00:00Z`).getUTCDay();
  await createActivity(page, { title: 'Prácticas', days: [jsDay === 0 ? 7 : jsDay], start: '09:00', end: '16:00' });
  await expect(page.locator('.plan-restore-btn')).toHaveCount(0);
  expect((await readActiveState(page)).skippedPlanSessions).toEqual([]);
  await expect(page.locator('.plan-summary')).not.toContainText('omitida');
});

test('ficha del examen: crear sin plan y generarlo después (semana, 2 meses y recarga)', async ({ page }) => {
  await freshPage(page);
  await page.locator('#autoEnabled').uncheck();
  await page.locator('#addExamBtn').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#fStudyPlan')).toBeChecked();
  await expect(page.locator('#examPlanBtn')).toBeHidden();
  await fillExamPlan(page, { title: 'Examen de Biología', subject: 'Biología', date: isoPlusDays(10) });
  await page.locator('#fStudyPlan').uncheck();
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });

  await expect(page.locator('.exam-item')).toHaveCount(1);
  await expect(page.locator('.plan-item')).toHaveCount(0);
  await expect(page.locator('.block--plan')).toHaveCount(0);
  let exam = (await readActiveState(page)).blocks.find((block) => block.type === 'examen');
  expect(exam.studyPlan).toBe(false);

  // The exam card offers to generate the plan instead of the switch.
  await page.locator('.exam-item').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#studyPlanSwitch')).toBeHidden();
  await expect(page.locator('#examPlanStatus')).toHaveText('Este examen aún no tiene plan de estudio.');
  await expect(page.locator('#examPlanBtn')).toHaveText('Generar plan');
  await page.locator('#examPlanBtn').click();
  // The card stays open and shows the new plan; a later save keeps it on.
  await expect(page.locator('#blockDialog')).toHaveAttribute('open', '');
  await expectCardStatus(page, 'Plan de estudio generado. 2 h objetivo');
  await expect(page.locator('#examPlanBtn')).toHaveText('Regenerar plan');
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });

  await expect(page.locator('#planList .plan-item-title')).toHaveText('Examen de Biología');
  await expect(page.locator('.plan-session-btn')).toHaveCount(3);
  expect(await page.locator('.block--plan').count()).toBeGreaterThan(0);
  await page.locator('#viewMonthsBtn').click();
  await expect(page.locator('.month-event--plan')).toHaveCount(3);
  exam = (await readActiveState(page)).blocks.find((block) => block.type === 'examen');
  expect(exam.studyPlan).toBe(true);

  // Omitting and restoring work on the generated plan and survive a reload.
  await omitFirstPlanSession(page);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.plan-session-btn')).toHaveCount(2);
  await page.locator('.plan-restore-btn').click();
  await expect(page.locator('.plan-session-btn')).toHaveCount(3);
  await page.locator('.exam-item').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#examPlanBtn')).toHaveText('Regenerar plan');
  await expect(page.locator('#examPlanStatus')).toContainText('2 h objetivo');
});

test('ficha del examen: regenerar plan con confirmación cancelada y aceptada', async ({ page }) => {
  await startWithOmittedSession(page);

  await page.locator('.plan-edit-btn').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#examPlanBtn')).toHaveText('Regenerar plan');
  await expect(page.locator('#examPlanStatus')).toContainText('1 sesión omitida');
  await expect(page.locator('#examPlanStatus')).toHaveClass(/is-warning/);

  // The form is validated before asking.
  let confirmMessage = '';
  page.on('dialog', (dialog) => {
    confirmMessage = dialog.message();
    return dialog.dismiss();
  });
  await page.locator('#fStudyWindowEnd').fill('08:00');
  await page.locator('#examPlanBtn').click();
  await expect(page.locator('#formError')).toBeVisible();
  await expect(page.locator('#fStudyWindowEnd')).toHaveAttribute('aria-invalid', 'true');
  expect(confirmMessage).toBe('');
  await page.locator('#fStudyWindowEnd').fill('16:00');

  // Cancel keeps the plan, the omitted session and the stored data unchanged.
  await page.locator('#fStudyHours').fill('3');
  const storageBefore = await page.evaluate(() => ({ ...localStorage }));
  await page.locator('#examPlanBtn').click();
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(storageBefore);
  expect(confirmMessage).toContain('y se restaurará 1 sesión omitida.');
  await expect(page.locator('#blockDialog')).toHaveAttribute('open', '');
  await expect(page.locator('#examPlanBtn')).toBeFocused();
  await expect(page.locator('#examPlanStatus')).toContainText('1 sesión omitida');
  let state = await readActiveState(page);
  expect(state.blocks.find((block) => block.type === 'examen').studyHours).toBe(2);
  expect(state.skippedPlanSessions).toHaveLength(1);

  // Accepting saves the edited values, restores the omitted session and
  // updates the summary in the open card, keeping focus on the button.
  page.removeAllListeners('dialog');
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#examPlanBtn').click();
  await expect(page.locator('#blockDialog')).toHaveAttribute('open', '');
  await expectCardStatus(page, 'Plan de estudio regenerado. 3 h objetivo');
  await expect(page.locator('#examPlanStatus')).not.toContainText('omitida');
  await expect(page.locator('#examPlanStatus')).toHaveClass(/is-ok/);
  await expect(page.locator('#examPlanBtn')).toBeFocused();
  state = await readActiveState(page);
  expect(state.blocks.find((block) => block.type === 'examen').studyHours).toBe(3);
  expect(state.skippedPlanSessions).toEqual([]);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  await expect(page.locator('.plan-edit-btn')).toBeFocused();
  await expect(page.locator('#planList .plan-summary')).toContainText('3 h objetivo');
  await expect(page.locator('.plan-restore-btn')).toHaveCount(0);
});

test('ficha del examen: regenerar conserva las sesiones omitidas de otro examen', async ({ page }) => {
  await freshPage(page);
  await page.locator('#autoEnabled').uncheck();
  // Física is earlier, so its plan does not depend on Química's.
  await addExam(page, { title: 'Examen de Física', subject: 'Física', date: isoPlusDays(8) });
  await addExam(page, { title: 'Examen de Química', subject: 'Química', date: isoPlusDays(10) });
  const [physicsPlan, chemistryPlan] = [page.locator('.plan-item').nth(0), page.locator('.plan-item').nth(1)];
  await physicsPlan.locator('.plan-session-omit').first().click();
  await chemistryPlan.locator('.plan-session-omit').first().click();
  let state = await readActiveState(page);
  const physicsId = state.blocks.find((block) => block.subject === 'Física').id;
  const physicsKeys = state.skippedPlanSessions.filter((key) => key.startsWith(`${physicsId}|`));
  expect(physicsKeys).toHaveLength(1);
  expect(state.skippedPlanSessions).toHaveLength(2);

  await chemistryPlan.locator('.plan-edit-btn').click();
  await page.waitForSelector('#blockDialog[open]');
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#examPlanBtn').click();
  await expectCardStatus(page, 'Plan de estudio regenerado');
  state = await readActiveState(page);
  expect(state.skippedPlanSessions).toEqual(physicsKeys);
});

test('ficha del examen: generar el plan de un examen pasado explica que no hay días', async ({ page }) => {
  await freshPage(page);
  await addExam(
    page,
    { title: 'Examen de Latín', subject: 'Latín', date: isoPlusDays(-2) },
    { studyPlan: false },
  );

  await page.locator('.exam-item').click();
  await page.waitForSelector('#blockDialog[open]');
  await page.locator('#examPlanBtn').click();
  const pastText =
    'El examen ya ha pasado: no quedan días previos para planificar estudio. Cambia la fecha del examen si quieres planificar estudio.';
  await expectCardStatus(page, pastText);
  await expect(page.locator('#examPlanStatus')).toHaveText(pastText);
  await expect(page.locator('#examPlanStatus')).toHaveClass(/is-warning/);
  await page.locator('#cancelBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  await expect(page.locator('.plan-item')).toHaveCount(0);
  await expect(page.locator('.block--plan')).toHaveCount(0);
});

test('copia de seguridad: conserva exámenes sin plan y normaliza studyPlan malformado', async ({ page }) => {
  await freshPage(page);
  const exam = (id, extra) => ({
    id, title: `Examen ${id}`, type: 'examen', day: 5, start: '09:00', end: '10:00', date: isoPlusDays(10), ...extra,
  });
  const blocks = [exam('sin-plan', { studyPlan: false }), exam('texto', { studyPlan: 'false' }), exam('ausente', {})];
  await page.locator('#profileMenuBtn').click();
  await page.waitForSelector('#profileDialog[open]');
  await page.setInputFiles('#importProfileInput', {
    name: 'copia.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ plan: { blocks } })),
  });
  await page.waitForSelector('#shareDialog[open]');
  await page.locator('[data-share-action="import-new"]').click();
  await page.waitForSelector('#shareDialog', { state: 'hidden' });
  const studyPlans = (state) => Object.fromEntries(state.blocks.map((block) => [block.id, block.studyPlan]));
  const expected = { 'sin-plan': false, texto: true, ausente: true };
  expect(studyPlans(await readActiveState(page))).toEqual(expected);
  await expect(page.locator('.plan-item')).toHaveCount(2);

  // Exporting it again keeps the exam without a plan.
  await page.locator('#profileMenuBtn').click();
  await page.waitForSelector('#profileDialog[open]');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#exportProfileBtn').click(),
  ]);
  const backup = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  expect(studyPlans(backup.plan)).toEqual(expected);
});

test('reserva automática: la materia se guarda sin espacios sobrantes', async ({ page }) => {
  await freshPage(page);
  await page.locator('#autoSubject').fill('  Química ');
  await page.waitForFunction(() => document.querySelector('.block--auto .block-title')?.textContent === 'Estudiar Química');
  expect((await readActiveState(page)).autoStudy.subject).toBe('Química');
  const options = await page.locator('#filterSubject option').evaluateAll((els) => els.map((el) => el.value));
  expect(options).toContain('Química');
  expect(options.some((value) => value !== value.trim())).toBe(false);
  await page.locator('#filterSubject').selectOption('Química');
  await expect(page.locator('.block--auto')).toHaveCount(6);
});

test('restablecer el plan de ejemplo limpia los filtros activos', async ({ page }) => {
  await freshPage(page);
  await page.locator('#searchInput').fill('zzz-no-existe');
  await expect(page.locator('.block')).toHaveCount(0);
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#resetBtn').click();
  await expect(page.locator('#toast')).toContainText('Plan de ejemplo restablecido');
  await expect(page.locator('#searchInput')).toHaveValue('');
  await expect(page.locator('#clearFiltersBtn')).toBeHidden();
  await expect(page.locator('.block')).toHaveCount(7);
});

test('límites de tamaño: copia de seguridad de más de 1 MB y enlace que se descomprime a más de 256 KB', async ({ page }) => {
  await freshPage(page);
  await page.locator('#profileMenuBtn').click();
  await page.waitForSelector('#profileDialog[open]');
  await page.setInputFiles('#importProfileInput', {
    name: 'grande.json',
    mimeType: 'application/json',
    buffer: Buffer.alloc(1024 * 1024 + 1, ' '),
  });
  await expect(page.locator('#toast')).toContainText('demasiado grande (máximo 1 MB)');
  await expect(page.locator('#shareDialog')).toBeHidden();
  await page.locator('#closeProfileDialog').click();

  const json = JSON.stringify({ v: 1, name: 'Grande', plan: { blocks: [], padding: 'a'.repeat(300 * 1024) } });
  const payload = `z.${zlib.deflateRawSync(Buffer.from(json)).toString('base64url')}`;
  await page.goto(`./#plan=${payload}`, { waitUntil: 'networkidle' });
  await expect(page.locator('#toast')).toContainText('El plan compartido es demasiado grande');
  await expect(page.locator('#shareDialog')).toBeHidden();
  expect(page.url()).not.toContain('#plan=');
  await expect(page.locator('.block').first()).toBeVisible();
});

test('PWA: service worker, caché y recarga sin conexión', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload({ waitUntil: 'networkidle' });
  const sw = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return {
      active: Boolean(registration.active),
      controller: Boolean(navigator.serviceWorker.controller),
      caches: await caches.keys(),
    };
  });
  expect(sw.active).toBe(true);
  expect(sw.controller).toBe(true);
  expect(sw.caches).toContain('plan-estudio-v13');

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.planner-card')).toBeVisible();
  await expect(page.locator('.mobile-day-tab, .day-col').first()).toBeVisible();
  await context.setOffline(false);
});

/* ---------- Se repite: «Todas las semanas» / «Solo esta semana» ---------- */
// The fixed clock puts the current week at 21–27 Dec 2026.

async function createBlock(page, { title, type, days, repeat = 'weekly', start = '10:00', end = '11:00' }) {
  await page.locator('#addBtn').click();
  await page.waitForSelector('#blockDialog[open]');
  // "Todas las semanas" is the default, as before this option existed.
  await expect(page.locator('#fRepeatWeekly')).toBeChecked();
  await page.locator('#fTitle').fill(title);
  await page.locator(`input[name="type"][value="${type}"]`).check();
  await setFormDays(page, days);
  await page.locator('#fStart').fill(start);
  await page.locator('#fEnd').fill(end);
  if (repeat === 'once') await page.getByRole('radio', { name: 'Solo esta semana' }).check();
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
}

const blocksTitled = (page, title, dateISO = '') =>
  page.locator(`${dateISO ? `.day-col[data-date="${dateISO}"] ` : ''}.block`, { hasText: title });

async function savedBlocksTitled(page, title) {
  return (await readActiveState(page)).blocks.filter((block) => block.title === title);
}

test('se repite «Solo esta semana»: clase, actividad y estudio solo en la semana vista, también tras recargar', async ({ page }) => {
  await freshPage(page);
  await page.locator('#nextPeriodBtn').click();
  await expect(page.locator('#periodLabel')).toContainText('28 dic');
  const items = [
    { type: 'clase', title: 'Clase de refuerzo', day: 1, date: '2026-12-28' },
    { type: 'actividad', title: 'Dentista', day: 3, date: '2026-12-30' },
    { type: 'estudio', title: 'Repaso de Química', day: 5, date: '2027-01-01' },
  ];
  for (const item of items) {
    await createBlock(page, { type: item.type, title: item.title, days: [item.day], repeat: 'once' });
    await expect(blocksTitled(page, item.title, item.date)).toHaveCount(1);
    const [saved] = await savedBlocksTitled(page, item.title);
    expect(saved).toMatchObject({ type: item.type, day: item.day, date: item.date, seriesId: '' });
  }

  // Not in the previous week (21–27 dic) nor in the one after (4–10 ene).
  await page.locator('#prevPeriodBtn').click();
  for (const item of items) await expect(blocksTitled(page, item.title)).toHaveCount(0);
  await page.locator('#nextPeriodBtn').click();
  await page.locator('#nextPeriodBtn').click();
  await expect(page.locator('#periodLabel')).toContainText('4 – 10 ene');
  for (const item of items) await expect(blocksTitled(page, item.title)).toHaveCount(0);

  // After reloading, still only in that week and the dialog shows the option.
  await page.reload({ waitUntil: 'networkidle' });
  for (const item of items) await expect(blocksTitled(page, item.title)).toHaveCount(0);
  await page.locator('#nextPeriodBtn').click();
  for (const item of items) await expect(blocksTitled(page, item.title, item.date)).toHaveCount(1);
  await blocksTitled(page, 'Dentista').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#fRepeatOnce')).toBeChecked();
  await expect(page.locator('#repeatHint')).toContainText('28 dic 2026 – 3 ene 2027');
  await page.locator('#cancelBtn').click();
});

test('se repite «Todas las semanas» (por defecto): se repite cada semana; el examen no muestra la opción', async ({ page }) => {
  await freshPage(page);
  await createBlock(page, { type: 'actividad', title: 'Natación', days: [4] });
  const [saved] = await savedBlocksTitled(page, 'Natación');
  expect(saved).toMatchObject({ day: 4, date: '' });
  await expect(blocksTitled(page, 'Natación', '2026-12-24')).toHaveCount(1);
  await page.locator('#nextPeriodBtn').click();
  await expect(blocksTitled(page, 'Natación', '2026-12-31')).toHaveCount(1);
  await page.locator('#nextPeriodBtn').click();
  await expect(blocksTitled(page, 'Natación', '2027-01-07')).toHaveCount(1);

  // Exams keep their own date field instead of the repeat option.
  await page.locator('#addBtn').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#repeatField')).toBeVisible();
  await page.locator('input[name="type"][value="examen"]').check();
  await expect(page.locator('#repeatField')).toBeHidden();
  await expect(page.locator('#fDate')).toBeVisible();
  await page.locator('input[name="type"][value="estudio"]').check();
  await expect(page.locator('#repeatField')).toBeVisible();
  await page.locator('#cancelBtn').click();
});

test('se repite «Solo esta semana» en varios días: mismo grupo y edición conjunta', async ({ page }) => {
  await freshPage(page);
  await createBlock(page, { type: 'estudio', title: 'Estudio intensivo', days: [1, 3, 5], repeat: 'once' });
  let group = await savedBlocksTitled(page, 'Estudio intensivo');
  expect(group.map((block) => [block.day, block.date]).sort()).toEqual([
    [1, '2026-12-21'],
    [3, '2026-12-23'],
    [5, '2026-12-25'],
  ]);
  const { seriesId } = group[0];
  expect(seriesId).toBeTruthy();
  expect(group.every((block) => block.seriesId === seriesId)).toBe(true);
  await expect(blocksTitled(page, 'Estudio intensivo')).toHaveCount(3);

  // "Aplicar a todos los días del evento" keeps the group and its dates.
  await blocksTitled(page, 'Estudio intensivo', '2026-12-23').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#fRepeatOnce')).toBeChecked();
  await expect(page.locator('#seriesOptionsHint')).toContainText('3 días');
  await page.locator('#applySeriesCheckbox').check();
  await page.locator('#fLocation').fill('Biblioteca');
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  group = await savedBlocksTitled(page, 'Estudio intensivo');
  expect(group.map((block) => [block.day, block.date, block.location, block.seriesId]).sort()).toEqual([
    [1, '2026-12-21', 'Biblioteca', seriesId],
    [3, '2026-12-23', 'Biblioteca', seriesId],
    [5, '2026-12-25', 'Biblioteca', seriesId],
  ]);
  await page.locator('#nextPeriodBtn').click();
  await expect(blocksTitled(page, 'Estudio intensivo')).toHaveCount(0);
});

test('editar la repetición: de «Todas las semanas» a «Solo esta semana» y vuelta, con recarga', async ({ page }) => {
  await freshPage(page);
  // The weekly example class, opened from its occurrence in the next week.
  await page.locator('#nextPeriodBtn').click();
  await blocksTitled(page, 'Clase particular', '2026-12-28').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#fRepeatWeekly')).toBeChecked();
  await expect(page.locator('#repeatHint')).toContainText('28 dic 2026 – 3 ene 2027');
  await page.getByRole('radio', { name: 'Solo esta semana' }).check();
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  let [saved] = await savedBlocksTitled(page, 'Clase particular');
  expect(saved).toMatchObject({ day: 1, date: '2026-12-28' });
  await expect(blocksTitled(page, 'Clase particular', '2026-12-28')).toHaveCount(1);
  await page.locator('#nextPeriodBtn').click();
  await expect(blocksTitled(page, 'Clase particular')).toHaveCount(0);

  // After reloading, the current week no longer has it; back to weekly.
  await page.reload({ waitUntil: 'networkidle' });
  await expect(blocksTitled(page, 'Clase particular')).toHaveCount(0);
  await page.locator('#nextPeriodBtn').click();
  await blocksTitled(page, 'Clase particular', '2026-12-28').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#fRepeatOnce')).toBeChecked();
  await page.getByRole('radio', { name: 'Todas las semanas' }).check();
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  [saved] = await savedBlocksTitled(page, 'Clase particular');
  expect(saved).toMatchObject({ day: 1, date: '' });
  await page.locator('#prevPeriodBtn').click();
  await expect(blocksTitled(page, 'Clase particular', '2026-12-21')).toHaveCount(1);
  await page.locator('#nextPeriodBtn').click();
  await page.locator('#nextPeriodBtn').click();
  await expect(blocksTitled(page, 'Clase particular', '2027-01-04')).toHaveCount(1);
});

test('bloque de «Solo esta semana»: arrastrar, mover de día y duplicar conservan su semana', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1050 });
  await freshPage(page);
  await createBlock(page, { type: 'actividad', title: 'Mudanza', days: [2], repeat: 'once' });

  // Desktop drag to Thursday of the same week.
  const blockBox = await blocksTitled(page, 'Mudanza').boundingBox();
  const colBox = await page.locator('.day-col[data-day="4"]').boundingBox();
  const y = blockBox.y + blockBox.height / 2;
  await page.mouse.move(blockBox.x + blockBox.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(colBox.x + colBox.width / 2, y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await savedBlocksTitled(page, 'Mudanza'))[0]?.date).toBe('2026-12-24');
  expect((await savedBlocksTitled(page, 'Mudanza'))[0].day).toBe(4);

  // Mobile action sheet: move to Saturday, then duplicate to Sunday. Clicks
  // within 600 ms of a drag are ignored, so wait that out first.
  await page.clock.fastForward(650);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.mobile-day-tab[data-mobile-date="2026-12-24"]').click();
  const longPress = async () => {
    const mobileBlock = page.locator('.mobile-block', { hasText: 'Mudanza' }).first();
    await mobileBlock.scrollIntoViewIfNeeded();
    const box = await mobileBlock.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.clock.fastForward(650);
    await page.mouse.up();
    await page.waitForSelector('#blockActionsDialog[open]');
  };
  await longPress();
  await page.locator('[data-block-action="move"]').click();
  await page.locator('[data-move-day="6"]').click();
  await page.waitForSelector('#blockActionsDialog', { state: 'hidden' });
  expect((await savedBlocksTitled(page, 'Mudanza'))[0]).toMatchObject({ day: 6, date: '2026-12-26' });
  await longPress();
  await page.locator('[data-block-action="duplicate"]').click();
  await page.waitForSelector('#blockActionsDialog', { state: 'hidden' });
  const [copy] = await savedBlocksTitled(page, 'Mudanza (copia)');
  expect(copy).toMatchObject({ day: 7, date: '2026-12-27', seriesId: '' });

  // Nothing leaks into the next week.
  await page.setViewportSize({ width: 1280, height: 1050 });
  await page.locator('#nextPeriodBtn').click();
  await expect(blocksTitled(page, 'Mudanza')).toHaveCount(0);
});

test('duplicar un bloque «Solo esta semana» del domingo: el aviso da la fecha y se ve la copia', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await freshPage(page);
  await createBlock(page, { type: 'actividad', title: 'Excursión', days: [7], repeat: 'once' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.mobile-day-tab[data-mobile-date="2026-12-27"]').click();
  const block = page.locator('.mobile-block', { hasText: 'Excursión' }).first();
  await block.scrollIntoViewIfNeeded();
  const box = await block.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.clock.fastForward(650);
  await page.mouse.up();
  await page.waitForSelector('#blockActionsDialog[open]');
  await page.locator('[data-block-action="duplicate"]').click();
  await page.waitForSelector('#blockActionsDialog', { state: 'hidden' });

  // The copy goes to the next day (Monday of the next week), and that is shown.
  await expect(page.locator('#toast')).toContainText('Bloque duplicado en lunes 28 dic');
  await expect(page.locator('.mobile-day-tab[data-mobile-date="2026-12-28"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.mobile-block', { hasText: 'Excursión (copia)' })).toBeVisible();
  const [copy] = await savedBlocksTitled(page, 'Excursión (copia)');
  expect(copy).toMatchObject({ day: 1, date: '2026-12-28', seriesId: '' });
});

test('reserva automática: la nota cuenta los huecos de la semana visible con bloques «Solo esta semana»', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await freshPage(page);
  const note = page.locator('#autoNote');
  await expect(note).toHaveText('6 huecos reservados · 12 h de estudio de Física.');
  await createBlock(page, {
    type: 'actividad', title: 'Ocupa la tarde', days: [3], start: '16:00', end: '18:00', repeat: 'once',
  });
  await expect(page.locator('.block--auto')).toHaveCount(5);
  await expect(note).toHaveText('5 huecos reservados · 10 h de estudio de Física.');
  // The next week keeps its Wednesday suggestion, and so does the note.
  await page.locator('#nextPeriodBtn').click();
  await expect(page.locator('.block--auto')).toHaveCount(6);
  await expect(note).toHaveText('6 huecos reservados · 12 h de estudio de Física.');

  // With every suggestion of the week removed, the note says so (not "no gaps").
  await page.evaluate(() => {
    const key = `plan-estudio-data-v1:${localStorage.getItem('plan-estudio-active-profile-v1')}`;
    const saved = JSON.parse(localStorage.getItem(key));
    saved.skippedAutoDates = ['2026-12-22', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'];
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.block--auto')).toHaveCount(0);
  await expect(note).toHaveText('Has eliminado las sugerencias de esta semana.');
  await expect(page.locator('#restoreAutoBtn')).toBeVisible();
});

test('importar un bloque con día y fecha desalineados: manda la fecha', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await freshPage(page);
  // Tuesday (day 2) but dated Thursday 24 Dec.
  const blocks = [
    { id: 'desalineado', title: 'Tutoría importada', type: 'clase', day: 2, start: '10:00', end: '11:00', date: '2026-12-24' },
  ];
  await page.locator('#profileMenuBtn').click();
  await page.waitForSelector('#profileDialog[open]');
  await page.setInputFiles('#importProfileInput', {
    name: 'copia.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ plan: { blocks } })),
  });
  await page.waitForSelector('#shareDialog[open]');
  await page.locator('[data-share-action="import-new"]').click();
  await page.waitForSelector('#shareDialog', { state: 'hidden' });

  expect((await savedBlocksTitled(page, 'Tutoría importada'))[0]).toMatchObject({ day: 4, date: '2026-12-24' });
  await blocksTitled(page, 'Tutoría importada', '2026-12-24').click();
  await page.waitForSelector('#blockDialog[open]');
  await expect(page.locator('#dialogEyebrow')).toContainText('Jueves');
  const checkedDays = await page
    .locator('#fDays input:checked')
    .evaluateAll((inputs) => inputs.map((input) => Number(input.value)));
  expect(checkedDays).toEqual([4]);
  await expect(page.locator('#fRepeatOnce')).toBeChecked();
  // Saving without changes keeps it on Thursday 24.
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  expect((await savedBlocksTitled(page, 'Tutoría importada'))[0]).toMatchObject({ day: 4, date: '2026-12-24' });
  await expect(blocksTitled(page, 'Tutoría importada', '2026-12-24')).toHaveCount(1);
});
