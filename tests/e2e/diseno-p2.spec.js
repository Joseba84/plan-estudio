import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contrastRatio } from '../../logic.js';
import { freshPage, isoPlusDays } from './helpers.js';

const PROJECT_RING = '3px solid rgb(47, 91, 79)';

async function axeViolations(page) {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    targets: violation.nodes.slice(0, 6).map((node) => node.target.join(' ')),
  }));
}

async function createEmptyProfile(page) {
  await page.locator('#profileMenuBtn').click();
  await page.waitForSelector('#profileDialog[open]');
  await page.locator('#newProfileName').fill('Vacío');
  await page.locator('#createProfileBtn').click();
  await page.waitForSelector('#profileDialog', { state: 'hidden' });
}

async function seedLongOverlapWeek(page) {
  await page.evaluate(() => {
    const active = localStorage.getItem('plan-estudio-active-profile-v1');
    const key = `plan-estudio-data-v1:${active}`;
    const data = JSON.parse(localStorage.getItem(key));
    const base = (overrides = {}) => ({
      id: `p2-${Math.random().toString(36).slice(2, 8)}`,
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
    const subjects = [
      ['Matemáticas', '#ff0000', 'Mat'],
      ['Física', '#0057ff', 'Fis'],
      ['Química', '#ffaa00', 'Qui'],
      ['Historia', '#00c853', 'His'],
      ['Filosofía', '#8e44ad', 'Fil'],
    ];
    data.subjectStyles = Object.fromEntries(
      subjects.map(([subject, color, tag]) => [subject, { color, tag }]),
    );
    data.blocks = [
      base({
        id: 'overlap-1',
        title: 'Clase particular de Matemáticas con un título largo para comprobar el ajuste',
        type: 'clase',
        subject: 'Matemáticas',
        day: 2,
        start: '09:00',
        end: '10:00',
        location: 'Aula 2B',
        notes: 'Traer calculadora, apuntes del tema y repasar derivadas antes de la clase.',
      }),
      base({
        id: 'overlap-2',
        title: 'Estudio de Física cuántica y problemas de examen',
        type: 'estudio',
        subject: 'Física',
        day: 2,
        start: '09:00',
        end: '10:00',
        location: 'Biblioteca',
        notes: 'Capítulo 4 y ejercicios 12–18.',
      }),
      base({
        id: 'overlap-3',
        title: 'Actividad de laboratorio de Química',
        type: 'actividad',
        subject: 'Química',
        day: 2,
        start: '09:30',
        end: '10:30',
        location: 'Laboratorio 1',
      }),
      base({
        id: 'long-history',
        title: 'Repaso de Historia contemporánea con notas muy largas',
        type: 'estudio',
        subject: 'Historia',
        day: 3,
        start: '11:00',
        end: '12:00',
        location: 'Sala 3',
        notes: 'Resumir el tema 5 y preparar el esquema para el examen final.',
      }),
      base({
        id: 'long-philosophy',
        title: 'Examen final de Filosofía',
        type: 'examen',
        subject: 'Filosofía',
        day: 4,
        start: '09:00',
        end: '10:30',
        date: '2026-12-24',
        studyHours: 3,
        studyWindowStart: '09:00',
        studyWindowEnd: '18:00',
        maxDailyMinutes: 120,
      }),
    ];
    data.autoStudy = {
      enabled: true,
      subject: 'Física',
      days: [1, 2, 3, 4, 5, 6, 7],
      start: '16:00',
      end: '18:00',
    };
    data.skippedAutoDates = [];
    data.skippedPlanSessions = [];
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.day-col .block, .mobile-block').first()).toBeVisible();
}

async function seedTwoMonthEvents(page) {
  await page.evaluate(() => {
    const active = localStorage.getItem('plan-estudio-active-profile-v1');
    const key = `plan-estudio-data-v1:${active}`;
    const data = JSON.parse(localStorage.getItem(key));
    const base = (overrides = {}) => ({
      id: `ev-${Math.random().toString(36).slice(2, 8)}`,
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
    data.blocks = [
      base({
        id: 'ev-exam-1',
        title: 'Examen de Física',
        type: 'examen',
        subject: 'Física',
        day: 4,
        start: '09:00',
        end: '10:30',
        date: '2026-12-23',
        studyHours: 3,
        studyWindowStart: '09:00',
        studyWindowEnd: '18:00',
        maxDailyMinutes: 120,
      }),
      base({
        id: 'ev-exam-2',
        title: 'Parcial de Historia',
        type: 'examen',
        subject: 'Historia',
        day: 2,
        start: '09:00',
        end: '10:00',
        date: '2027-01-12',
        studyHours: 2,
        studyWindowStart: '09:00',
        studyWindowEnd: '18:00',
        maxDailyMinutes: 120,
      }),
      base({
        id: 'ev-class',
        title: 'Clase de Cálculo',
        type: 'clase',
        subject: 'Matemáticas',
        day: 2,
        start: '11:00',
        end: '12:30',
        location: 'Aula 1',
      }),
    ];
    data.autoStudy.enabled = false;
    data.skippedAutoDates = [];
    data.skippedPlanSessions = [];
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.day-col .block, .mobile-block').first()).toBeVisible();
}

async function seedScrollableDay(page) {
  await page.evaluate(() => {
    const active = localStorage.getItem('plan-estudio-active-profile-v1');
    const key = `plan-estudio-data-v1:${active}`;
    const data = JSON.parse(localStorage.getItem(key));
    const base = (overrides = {}) => ({
      id: `scroll-${Math.random().toString(36).slice(2, 8)}`,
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
    data.subjectStyles = data.subjectStyles || {};
    data.subjectStyles.Historia = { color: '#0057ff', tag: 'Hi' };
    data.blocks = Array.from({ length: 8 }, (_, index) =>
      base({
        id: `scroll-block-${index}`,
        title: `Bloque ${index + 1} de estudio con un título largo para hacer scroll`,
        type: 'estudio',
        subject: 'Historia',
        day: 2,
        start: `${String(8 + index).padStart(2, '0')}:00`,
        end: `${String(9 + index).padStart(2, '0')}:00`,
        location: 'Aula 2B',
        notes: 'Nota larga para que el panel del día y la página tengan altura suficiente.',
      }),
    );
    data.autoStudy.enabled = false;
    data.skippedAutoDates = [];
    data.skippedPlanSessions = [];
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.day-col .block, .mobile-block').first()).toBeVisible();
}

async function seedExamOnlyMonths(page) {
  await page.evaluate(() => {
    const active = localStorage.getItem('plan-estudio-active-profile-v1');
    const key = `plan-estudio-data-v1:${active}`;
    const data = JSON.parse(localStorage.getItem(key));
    const base = (overrides = {}) => ({
      id: `ev-${Math.random().toString(36).slice(2, 8)}`,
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
    data.subjectStyles = data.subjectStyles || {};
    data.subjectStyles.Matemáticas = { color: '#00c853', tag: 'Mat' };
    data.blocks = [
      ...[
        ['2026-12-23', 'Examen de Física'],
        ['2026-12-28', 'Examen de Química'],
        ['2027-01-05', 'Examen de Historia'],
        ['2027-01-15', 'Examen de Filosofía'],
      ].map(([date, title], index) =>
        base({
          id: `exam-only-${index}`,
          title,
          type: 'examen',
          subject: title.replace('Examen de ', ''),
          day: 2,
          start: '09:00',
          end: '10:30',
          date,
          studyPlan: false,
        }),
      ),
      base({
        id: 'routine-class',
        title: 'Clase semanal de Matemáticas',
        type: 'clase',
        subject: 'Matemáticas',
        day: 2,
        start: '11:00',
        end: '12:30',
        location: 'Aula 1',
      }),
    ];
    data.autoStudy.enabled = false;
    data.skippedAutoDates = [];
    data.skippedPlanSessions = [];
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.day-col .block, .mobile-block').first()).toBeVisible();
}

function parseRgb(value) {
  const match = String(value).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!match) throw new Error(`Color no reconocido: ${value}`);
  return `#${[1, 2, 3]
    .map((index) => Number(match[index]).toString(16).padStart(2, '0'))
    .join('')}`;
}

function singleTextLineCount(locator) {
  return locator.evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node = null;
    while (walker.nextNode()) {
      if (walker.currentNode.textContent.trim()) {
        node = walker.currentNode;
        break;
      }
    }
    if (!node) return 0;
    const range = document.createRange();
    range.selectNodeContents(node);
    return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
  });
}

function smallControls(page) {
  return page.evaluate(() => {
    const dialog = document.querySelector('dialog[open]');
    const selector =
      'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
    return [...(dialog || document).querySelectorAll(selector)]
      .filter((el) => (dialog || !el.closest('dialog')) && !el.matches('.calendar-scroll'))
      .map((el) => ({ el, rect: el.getBoundingClientRect() }))
      .filter(({ el, rect }) => {
        if (!(rect.width > 0 && rect.height > 0)) return false;
        if (rect.bottom + window.scrollY <= 0) return false;
        if (el.closest('[hidden]') || el.closest('.skip-link')) return false;
        const styles = getComputedStyle(el);
        return (
          styles.display !== 'none' &&
          styles.visibility !== 'hidden' &&
          (rect.width < 44 || rect.height < 44)
        );
      })
      .map(({ el, rect }) => {
        const name = el.id || `${el.tagName.toLowerCase()}.${el.className}`;
        return `${name} ${rect.width.toFixed(1)}×${rect.height.toFixed(1)}`;
      });
  });
}

const summaryRingInfo = (item) =>
  item.evaluate((el) => {
    const styles = getComputedStyle(el);
    const outlineWidth = parseFloat(styles.outlineWidth) || 0;
    const outlineOffset = parseFloat(styles.outlineOffset) || 0;
    const ringPad = outlineWidth + outlineOffset;
    const itemRect = el.getBoundingClientRect();
    const list = el.closest('.months-summary-list');
    const clippedAncestors = [];
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
      const nodeStyles = getComputedStyle(node);
      const overflowValues = [nodeStyles.overflowX, nodeStyles.overflowY];
      if (!overflowValues.some((value) => ['hidden', 'clip', 'auto', 'scroll'].includes(value))) {
        continue;
      }
      const rect = node.getBoundingClientRect();
      const left = rect.left + node.clientLeft;
      const top = rect.top + node.clientTop;
      const right = left + node.clientWidth;
      const bottom = top + node.clientHeight;
      if (
        itemRect.left - ringPad < left - 0.5 ||
        itemRect.right + ringPad > right + 0.5 ||
        itemRect.top - ringPad < top - 0.5 ||
        itemRect.bottom + ringPad > bottom + 0.5
      ) {
        clippedAncestors.push(node.className || node.tagName);
      }
    }
    return {
      outline: `${styles.outlineWidth} ${styles.outlineStyle} ${styles.outlineColor}`,
      offset: styles.outlineOffset,
      ringPad,
      focusVisible: el.matches(':focus-visible'),
      listOverflow: list ? getComputedStyle(list).overflow : '',
      clippedAncestors,
    };
  });

const visibleFilledPrimaryCount = (page) =>
  page.evaluate(() => {
    const visible = (el) => {
      const styles = getComputedStyle(el);
      if (styles.display === 'none' || styles.visibility === 'hidden') return false;
      if (el.closest('[hidden]')) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.top < window.innerHeight && rect.bottom > 0;
    };
    return [...document.querySelectorAll('.btn-primary')].filter((el) => {
      if (!visible(el)) return false;
      const bg = getComputedStyle(el).backgroundColor;
      return !/rgba\(0, 0, 0, 0\)|transparent/.test(bg);
    }).length;
  });

test('P2-5 cabecera: una primaria, contexto agrupado y secundarias táctiles', async ({ page }) => {
  const viewports = [
    { width: 320, height: 568 },
    { width: 360, height: 740 },
    { width: 390, height: 844 },
    { width: 720, height: 800 },
    { width: 768, height: 1024 },
    { width: 844, height: 390 },
    { width: 1280, height: 800 },
  ];
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await freshPage(page);
      const label = `${colorScheme} ${viewport.width}×${viewport.height}`;
      const mobile = viewport.width <= 920;
      const info = await page.evaluate(() => {
        const profileBar = document.querySelector('.profile-bar').getBoundingClientRect();
        const topbarActions = [...document.querySelectorAll('.topbar-actions > button')].map(
          (el) => el.id,
        );
        const inProfileBar = [
          '#profileMenuBtn',
          '#sharePlanBtn',
          '#themeToggleBtn',
          '#printBtn',
        ].map((selector) => {
          const el = document.querySelector(selector);
          const rect = el.getBoundingClientRect();
          const styles = getComputedStyle(el);
          return {
            selector,
            inBar: Boolean(el.closest('.profile-bar')),
            visible: rect.width > 0 && rect.height > 0 && styles.display !== 'none',
            width: rect.width,
            height: rect.height,
            outlineWidth: styles.outlineWidth,
          };
        });
        const add = document.querySelector('#addBtn');
        const addRect = add.getBoundingClientRect();
        return {
          headerBottom: profileBar.bottom,
          topbarActions,
          inProfileBar,
          profileNoteCount: document.querySelectorAll('.profile-note').length,
          add: {
            width: addRect.width,
            height: addRect.height,
            scrollWidth: add.scrollWidth,
            clientWidth: add.clientWidth,
            whiteSpace: getComputedStyle(add).whiteSpace,
          },
          printLabelDisplay: getComputedStyle(document.querySelector('#printBtn .btn-label')).display,
          shareLabelDisplay: getComputedStyle(document.querySelector('.share-plan-btn-label'))
            .display,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      expect(info.overflow, `${label}: scroll horizontal`).toBeLessThanOrEqual(0);
      expect(info.profileNoteCount, `${label}: ayuda movida fuera de la cabecera`).toBe(0);
      expect(info.topbarActions, `${label}: solo la primaria en acciones`).toEqual(['addBtn']);
      expect(await singleTextLineCount(page.locator('#addBtn')), `${label}: etiqueta en 1 línea`).toBe(1);
      expect(info.add.scrollWidth, `${label}: etiqueta sin recorte`).toBeLessThanOrEqual(
        info.add.clientWidth + 1,
      );
      expect(info.headerBottom, `${label}: cabecera + perfil compacta`).toBeLessThanOrEqual(150);
      expect(info.add.height, `${label}: alto de la primaria`).toBeGreaterThanOrEqual(40);
      expect((await page.locator('#addBtn').getAttribute('aria-label')) || 'Nuevo bloque').toContain(
        'Nuevo bloque',
      );
      for (const control of info.inProfileBar) {
        expect(control.inBar, `${label}: ${control.selector} agrupado`).toBe(true);
        expect(control.visible, `${label}: ${control.selector} visible`).toBe(true);
        if (mobile) {
          expect(control.width, `${label}: ${control.selector} ancho táctil`).toBeGreaterThanOrEqual(44);
          expect(control.height, `${label}: ${control.selector} alto táctil`).toBeGreaterThanOrEqual(44);
        }
      }
      if (mobile) {
        expect(info.add.height, `${label}: primaria táctil`).toBeGreaterThanOrEqual(44);
        expect(info.printLabelDisplay).toBe('none');
        expect(info.shareLabelDisplay).toBe('none');
        for (const selector of ['#themeToggleBtn', '#printBtn', '#sharePlanBtn']) {
          await expect(page.locator(selector), `${label}: ${selector}`).toHaveAttribute(
            'aria-label',
            /.+/,
          );
        }
      } else {
        expect(info.printLabelDisplay).not.toBe('none');
        expect(info.shareLabelDisplay).not.toBe('none');
      }
      expect(await visibleFilledPrimaryCount(page), `${label}: una sola primaria visible`).toBe(1);
      if (viewport.width === 390) {
        expect(await axeViolations(page), `${label}: axe`).toEqual([]);
      }
    }
  }

  // Empty plan: the onboarding CTA is the only filled primary action in view.
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);
  await createEmptyProfile(page);
  expect(await visibleFilledPrimaryCount(page), 'vacío: una sola primaria').toBe(1);
  const emptyInfo = await page.evaluate(() => {
    const emptyAdd = document.querySelector('#emptyAddBtn');
    const topAdd = document.querySelector('#addBtn');
    return {
      emptyAddFilled: !/rgba\(0, 0, 0, 0\)|transparent/.test(
        getComputedStyle(emptyAdd).backgroundColor,
      ),
      topAddFilled: !/rgba\(0, 0, 0, 0\)|transparent/.test(
        getComputedStyle(topAdd).backgroundColor,
      ),
      headerBottom: document.querySelector('.profile-bar').getBoundingClientRect().bottom,
    };
  });
  expect(emptyInfo).toEqual({ emptyAddFilled: true, topAddFilled: false, headerBottom: 148 });

  // Focus ring visible on every secondary context control and primary action.
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);
  await page.keyboard.press('Tab'); // skip link
  await expect(page.locator('.skip-link')).toBeFocused();
  for (const selector of ['#addBtn', '#profileMenuBtn', '#sharePlanBtn', '#themeToggleBtn', '#printBtn']) {
    await page.keyboard.press('Tab');
    await expect(page.locator(selector), `${selector}: foco por teclado`).toBeFocused();
    const ring = await page.locator(selector).evaluate((el) => {
      const styles = getComputedStyle(el);
      return `${styles.outlineWidth} ${styles.outlineStyle} ${styles.outlineColor}`;
    });
    expect(ring, `${selector}: foco visible`).toBe(PROJECT_RING);
  }
});

test('P2-5/P1 narrow: a 200 % de zoom (160–195 px) todo control mide 44 px y nada desborda', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  for (const viewport of [
    { width: 160, height: 284 },
    { width: 180, height: 370 },
    { width: 195, height: 422 },
  ]) {
    await page.setViewportSize(viewport);
    await freshPage(page);
    const label = `${viewport.width}px`;
    const controls = await page.evaluate(() => {
      const dialog = document.querySelector('dialog[open]');
      const selector =
        'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
      return [...(dialog || document).querySelectorAll(selector)]
        .filter((el) => (dialog || !el.closest('dialog')) && !el.matches('.calendar-scroll'))
        .map((el) => ({ el, rect: el.getBoundingClientRect() }))
        .filter(({ el, rect }) => {
          if (!(rect.width > 0 && rect.height > 0)) return false;
          if (rect.bottom + window.scrollY <= 0) return false;
          if (el.closest('[hidden]') || el.closest('.skip-link')) return false;
          const styles = getComputedStyle(el);
          return (
            styles.display !== 'none' &&
            styles.visibility !== 'hidden' &&
            (rect.width < 44 || rect.height < 44)
          );
        })
        .map(({ el, rect }) => {
          const name = el.id || `${el.tagName.toLowerCase()}.${el.className}`;
          return `${name} ${rect.width.toFixed(1)}×${rect.height.toFixed(1)}`;
        });
    });
    expect(controls, `${label}: controles menores de 44 px`).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      `${label}: overflow horizontal`,
    ).toBeLessThanOrEqual(0);
  }
});

test('P2-5 onboarding vacío: 2×2 en 320/390 con CTA en primer viewport', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    await freshPage(page);
    await createEmptyProfile(page);
    const info = await page.evaluate(() => {
      const actions = document.querySelector('.empty-onboarding-actions');
      const buttons = [...actions.children].map((button) => {
        const rect = button.getBoundingClientRect();
        return {
          top: Math.round(rect.top),
          left: Math.round(rect.left),
          width: rect.width,
          height: rect.height,
        };
      });
      return {
        actionsHeight: actions.getBoundingClientRect().height,
        buttons,
        ctaBottom: document.querySelector('#emptyAddBtn').getBoundingClientRect().bottom,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    const label = `${viewport.width}px`;
    expect(info.overflow, `${label}: overflow`).toBeLessThanOrEqual(0);
    expect(info.buttons, `${label}: 4 acciones`).toHaveLength(4);
    expect([...new Set(info.buttons.map((button) => button.top))], `${label}: 2 filas`).toHaveLength(2);
    expect([...new Set(info.buttons.map((button) => button.left))], `${label}: 2 columnas`).toHaveLength(2);
    for (const button of info.buttons) {
      expect(button.width, `${label}: ancho táctil`).toBeGreaterThanOrEqual(44);
      expect(button.height, `${label}: alto táctil`).toBeGreaterThanOrEqual(44);
    }
    expect(info.actionsHeight, `${label}: altura 2×2`).toBeLessThanOrEqual(100);
    expect(info.ctaBottom, `${label}: CTA en el primer viewport`).toBeLessThanOrEqual(viewport.height);
    expect(await axeViolations(page), `${label}: axe`).toEqual([]);
  }

  // 160 px (200 % zoom): one column keeps every onboarding target >=44 px.
  await page.setViewportSize({ width: 160, height: 284 });
  await freshPage(page);
  await createEmptyProfile(page);
  const narrow = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    buttons: [...document.querySelectorAll('.empty-onboarding-actions > *')].map((button) => {
      const rect = button.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    }),
  }));
  expect(narrow.overflow, '160px: overflow').toBeLessThanOrEqual(0);
  expect(narrow.buttons, '160px: acciones').toHaveLength(4);
  for (const button of narrow.buttons) {
    expect(button.width, '160px: ancho táctil').toBeGreaterThanOrEqual(44);
    expect(button.height, '160px: alto táctil').toBeGreaterThanOrEqual(44);
  }
  expect(await smallControls(page), '160px: controles <44').toEqual([]);
});

test('P2-5/P1 narrow 160: plan, filtros activos y materias sin controles <44 ni overflow', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 160, height: 284 });
  await freshPage(page);
  await seedTwoMonthEvents(page);

  const planButtons = await page.evaluate(() =>
    [...document.querySelectorAll('.plan-session-btn')].map((button) => {
      const rect = button.getBoundingClientRect();
      const time = button.querySelector('.plan-session-time');
      return {
        width: rect.width,
        height: rect.height,
        timeOverflow: time ? time.scrollWidth > time.clientWidth + 1 : false,
      };
    }),
  );
  expect(planButtons.length, 'plan con sesiones').toBeGreaterThan(0);
  for (const button of planButtons) {
    expect(button.width, 'sesión de plan ancho').toBeGreaterThanOrEqual(44);
    expect(button.height, 'sesión de plan alto').toBeGreaterThanOrEqual(44);
    expect(button.timeOverflow, 'hora de sesión sin desborde').toBe(false);
  }
  expect(await smallControls(page), '160 plan: controles <44').toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    '160 plan: overflow',
  ).toBeLessThanOrEqual(0);

  await page.locator('.filters-summary').click();
  await page.locator('#searchInput').fill('Historia');
  await expect(page.locator('#clearFiltersBtn')).toBeVisible();
  await expect(page.locator('#filterCount')).toHaveText('1 activo');
  const filters = await page.evaluate(() => {
    const read = (selector) => {
      const el = document.querySelector(selector);
      const rect = el.getBoundingClientRect();
      return {
        width: rect.width,
        height: rect.height,
        left: rect.left,
        right: rect.right,
        visible: rect.width > 0 && rect.height > 0,
      };
    };
    return {
      clear: read('#clearFiltersBtn'),
      summary: read('.filters-summary'),
      searchWrap: read('.filter-search'),
      search: read('#searchInput'),
      type: read('#filterType'),
      subject: read('#filterSubject'),
      subjectsBtn: read('#subjectsBtn'),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  for (const [name, box] of Object.entries(filters)) {
    if (name === 'overflow') continue;
    expect(box.visible, `160 filtros ${name}: visible`).toBe(true);
    expect(box.width, `160 filtros ${name}: ancho`).toBeGreaterThanOrEqual(44);
    expect(box.height, `160 filtros ${name}: alto`).toBeGreaterThanOrEqual(44);
    expect(box.left, `160 filtros ${name}: izquierda`).toBeGreaterThanOrEqual(-0.5);
    expect(box.right, `160 filtros ${name}: derecha`).toBeLessThanOrEqual(160.5);
  }
  expect(filters.overflow, '160 filtros: overflow').toBeLessThanOrEqual(0);
  expect(await smallControls(page), '160 filtros: controles <44').toEqual([]);

  await page.locator('#subjectsBtn').click();
  await page.waitForSelector('#subjectsDialog[open]');
  const subjectInputs = await page.evaluate(() =>
    [...document.querySelectorAll('#subjectsDialog input')].map((input) => {
      const rect = input.getBoundingClientRect();
      return { type: input.type, width: rect.width, height: rect.height };
    }),
  );
  expect(subjectInputs.length, '160 materias: inputs').toBeGreaterThanOrEqual(6);
  for (const input of subjectInputs) {
    expect(input.width, `160 materias ${input.type}: ancho`).toBeGreaterThanOrEqual(44);
    expect(input.height, `160 materias ${input.type}: alto`).toBeGreaterThanOrEqual(44);
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    '160 materias: overflow',
  ).toBeLessThanOrEqual(0);
  expect(await smallControls(page), '160 materias: controles <44').toEqual([]);
  expect(await axeViolations(page), '160 materias: axe').toEqual([]);
});

test('P2-6 estados y contraste: reserva desactivada, perfil vacío y toast en reposo sin tapar cabecera/CTA', async ({
  page,
}) => {
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await freshPage(page);
    const readLabel = () =>
      page.evaluate(() => {
        const label = document.querySelector('#autoBody .field-label');
        let opacity = 1;
        for (let node = label; node instanceof Element; node = node.parentElement) {
          opacity *= Number(getComputedStyle(node).opacity);
        }
        return {
          color: getComputedStyle(label).color,
          background: getComputedStyle(document.querySelector('.auto-card')).backgroundColor,
          opacity,
        };
      });

    // Existing profile with the reserve switched off.
    await page.locator('#autoEnabled').uncheck();
    await expect(page.locator('#autoBody')).toHaveClass(/is-off/);
    const offLabel = await readLabel();
    expect(offLabel.opacity, `${colorScheme}: etiqueta sin atenuar`).toBe(1);
    expect(
      contrastRatio(parseRgb(offLabel.color), parseRgb(offLabel.background)),
      `${colorScheme}: contraste etiqueta con reserva apagada`,
    ).toBeGreaterThanOrEqual(4.5);
    expect(await axeViolations(page), `${colorScheme}: axe reserva apagada`).toEqual([]);

    // New empty profile starts with the reserve disabled as well.
    await createEmptyProfile(page);
    const emptyLabel = await readLabel();
    expect(
      contrastRatio(parseRgb(emptyLabel.color), parseRgb(emptyLabel.background)),
      `${colorScheme}: contraste etiqueta en perfil vacío`,
    ).toBeGreaterThanOrEqual(4.5);
    expect(emptyLabel.opacity).toBe(1);
    expect(await axeViolations(page), `${colorScheme}: axe perfil vacío`).toEqual([]);
  }

  // Success notice lives in the page flow: it never covers a title or CTA.
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await freshPage(page);
    await page.locator('.mobile-add-btn').click();
    await page.waitForSelector('#blockDialog[open]');
    await page.locator('#fTitle').fill('Tutoría de repaso');
    await page.locator('#saveBtn').click();
    await page.waitForSelector('#blockDialog', { state: 'hidden' });
    const toast = page.locator('#toast');
    await expect(toast, colorScheme).toBeVisible();
    await expect(toast).toHaveText('Bloque añadido');
    await expect(toast).toHaveAttribute('role', 'status');
    await expect(toast).toHaveAttribute('aria-live', 'polite');
    const geometry = await page.evaluate(() => {
      const rect = (selector) => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const box = el.getBoundingClientRect();
        const styles = getComputedStyle(el);
        if (styles.display === 'none' || box.width === 0) return null;
        return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
      };
      const overlap = (a, b) =>
        Boolean(a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom);
      const toastBox = rect('#toast');
      const targets = {
        addBtn: rect('#addBtn'),
        heroTitle: rect('.brand h1'),
        plannerTitle: rect('#plannerTitle'),
        dayTitle: rect('.mobile-day-title'),
        dayAddBtn: rect('.mobile-add-btn'),
        filtersSummary: rect('.filters-summary'),
      };
      const profileBottom = document.querySelector('.profile-bar').getBoundingClientRect().bottom;
      const toastStyles = getComputedStyle(document.querySelector('#toast'));
      return {
        position: toastStyles.position,
        overlaps: Object.fromEntries(
          Object.entries(targets).map(([name, box]) => [name, overlap(toastBox, box)]),
        ),
        toastBox,
        profileBottom,
      };
    });
    expect(geometry.position, `${colorScheme}: toast sticky`).toBe('sticky');
    expect(Object.values(geometry.overlaps), `${colorScheme}: toast en reposo sin tapar cabecera/CTA`).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(geometry.toastBox.top, `${colorScheme}: toast bajo la cabecera`).toBeGreaterThanOrEqual(
      geometry.profileBottom,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      `${colorScheme}: overflow con toast`,
    ).toBeLessThanOrEqual(0);
  }
});

test('P2-6 microcopy, peligro, perfiles y error junto al campo', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);

  // Profiles: plain-language heading, backup label and accessible error.
  await page.locator('#profileMenuBtn').click();
  await page.waitForSelector('#profileDialog[open]');
  await expect(page.locator('#profileDialog .eyebrow')).toHaveText('Tus perfiles');
  await expect(page.locator('#profileDialog')).toContainText('Guardar una copia (JSON)');
  await expect(page.locator('#profileDialog')).not.toContainText('Persistencia por usuario');
  await expect(page.locator('#profileDialog')).not.toContainText('Copia de seguridad del perfil');
  await page.locator('#createProfileBtn').click();
  await expect(page.locator('#profileError')).toHaveText('Escribe un nombre para el perfil.');
  await expect(page.locator('#newProfileName')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#newProfileName')).toHaveAttribute('aria-describedby', 'profileError');
  expect(await axeViolations(page), 'perfiles con error').toEqual([]);
  await page.locator('#closeProfileDialog').click();
  await page.waitForSelector('#profileDialog', { state: 'hidden' });

  // Create one exam, then read the share/import preview as a recipient.
  await page.locator('#addExamBtn').click();
  await page.waitForSelector('#blockDialog[open]');
  await page.locator('#fTitle').fill('Examen de Historia');
  await page.locator('#fSubject').fill('Historia');
  await page.locator('#fDate').fill(isoPlusDays(9));
  await page.locator('#fStart').fill('09:00');
  await page.locator('#fEnd').fill('10:30');
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });

  await page.locator('#sharePlanBtn').click();
  await page.waitForSelector('#shareDialog[open]');
  const shareUrl = await page.locator('#shareLinkInput').inputValue();
  await page.locator('#closeShareDialog').click();
  await page.waitForSelector('#shareDialog', { state: 'hidden' });
  await page.goto(shareUrl, { waitUntil: 'networkidle' });
  await page.waitForSelector('#shareDialog[open]');

  const stats = await page.locator('.share-import-summary .share-stat').allTextContents();
  expect(stats[0].replace(/\s+/g, ' ').trim(), 'bloques en singular/plural').toMatch(
    /^\d+ bloques?$/,
  );
  expect(stats[1].replace(/\s+/g, ' ').trim(), 'examen en singular').toBe('1 examen');
  expect(stats[2].replace(/\s+/g, ' ').trim(), 'reserva automática').toMatch(
    /^(Sí|No) reserva automática$/,
  );
  const overwrite = page.locator('[data-share-action="import-overwrite"]');
  const cancel = page.locator('[data-share-action="import-cancel"]');
  await expect(overwrite).toHaveText('Sustituir los bloques de «Mi plan»');
  await expect(overwrite).toHaveClass(/btn-danger-ghost/);
  const colors = await page.evaluate(() => ({
    overwrite: getComputedStyle(document.querySelector('[data-share-action="import-overwrite"]'))
      .color,
    cancel: getComputedStyle(document.querySelector('[data-share-action="import-cancel"]')).color,
  }));
  expect(colors.overwrite, 'peligro diferenciado').not.toBe(colors.cancel);
  expect(await axeViolations(page), 'importar plan').toEqual([]);
  await page.locator('#closeShareDialog').click();
  await page.waitForSelector('#shareDialog', { state: 'hidden' });

  // Field error sits next to its field, stays visible and is announced.
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    await freshPage(page);
    await page.locator('.mobile-add-btn').click();
    await page.waitForSelector('#blockDialog[open]');
    await page.locator('#saveBtn').click();
    await expect(page.locator('#formError')).toHaveText('El título es obligatorio.');
    const errorInfo = await page.locator('#formError').evaluate((el) => {
      const field = document.querySelector('#fTitle').getBoundingClientRect();
      const error = el.getBoundingClientRect();
      const dialog = document.querySelector('#blockDialog').getBoundingClientRect();
      const hit = document.elementFromPoint(error.left + error.width / 2, error.top + error.height / 2);
      return {
        gap: error.top - field.bottom,
        inDialog: error.top >= dialog.top && error.bottom <= dialog.bottom,
        onTop: el.contains(hit),
      };
    });
    expect(errorInfo.gap, `${viewport.width}px: aviso junto al campo`).toBeGreaterThanOrEqual(0);
    expect(errorInfo.gap, `${viewport.width}px: aviso junto al campo`).toBeLessThanOrEqual(24);
    expect(errorInfo.inDialog, `${viewport.width}px: aviso dentro del diálogo`).toBe(true);
    expect(errorInfo.onTop, `${viewport.width}px: aviso visible`).toBe(true);
    await expect(page.locator('#fTitle')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#fTitle')).toHaveAttribute('aria-describedby', 'formError');
    await expect(page.locator('#fTitle')).toBeFocused();
    expect(await axeViolations(page), `${viewport.width}px: axe con error`).toEqual([]);
    await page.locator('#cancelBtn').click();
    await page.waitForSelector('#blockDialog', { state: 'hidden' });
  }

  // Days error describes the group and the focused checkbox, and is announced.
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);
  await page.locator('.mobile-add-btn').click();
  await page.waitForSelector('#blockDialog[open]');
  await page.locator('#fTitle').fill('Sin días');
  await page.locator('#fDays input[type="checkbox"]').evaluateAll((inputs) => {
    inputs.forEach((input) => {
      input.checked = false;
    });
  });
  await page.locator('#saveBtn').click();
  await expect(page.locator('#formError')).toHaveText('Selecciona al menos un día.');
  await expect(page.locator('#fDays')).toHaveClass(/is-invalid/);
  await expect(page.locator('#fDays')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#fDays')).toHaveAttribute('aria-describedby', 'formError');
  const firstDayInput = page.locator('#fDays input[type="checkbox"]').first();
  await expect(firstDayInput).toBeFocused();
  await expect(firstDayInput).toHaveAttribute('aria-invalid', 'true');
  await expect(firstDayInput).toHaveAttribute('aria-describedby', 'formError');
  expect(await axeViolations(page), 'error de días: axe').toEqual([]);
  await page.locator('#cancelBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
});

test('P2-6 error de título visible a 160×284 y con CSS zoom 2 sobre 320', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  for (const config of [
    { width: 160, height: 284, zoom: 1 },
    { width: 320, height: 568, zoom: 2 },
  ]) {
    const label = `${config.width}px zoom ${config.zoom}`;
    await page.setViewportSize({ width: config.width, height: config.height });
    await freshPage(page);
    if (config.zoom > 1) {
      await page.evaluate(() => {
        document.documentElement.style.zoom = '2';
      });
    }
    await page.locator('.mobile-add-btn').click();
    await page.waitForSelector('#blockDialog[open]');
    await page.locator('#saveBtn').click();
    await expect(page.locator('#formError')).toHaveText('El título es obligatorio.');
    const info = await page.evaluate(() => {
      const dialog = document.querySelector('#blockDialog').getBoundingClientRect();
      const field = document.querySelector('#fTitle').getBoundingClientRect();
      const error = document.querySelector('#formError');
      const errorRect = error.getBoundingClientRect();
      const actions = document.querySelector('.modal-actions').getBoundingClientRect();
      const top = Math.max(dialog.top, 0);
      const bottom = Math.min(dialog.bottom, window.innerHeight);
      const hitField = document.elementFromPoint(
        field.left + field.width / 2,
        field.top + field.height / 2,
      );
      const hitError = document.elementFromPoint(
        errorRect.left + errorRect.width / 2,
        errorRect.top + errorRect.height / 2,
      );
      return {
        fieldVisible:
          field.top >= top - 0.5 && field.bottom <= bottom + 0.5 && field.bottom <= actions.top + 0.5,
        errorVisible:
          errorRect.top >= top - 0.5 &&
          errorRect.bottom <= bottom + 0.5 &&
          errorRect.bottom <= actions.top + 0.5,
        hitField: hitField ? hitField.id : '',
        hitError: error.contains(hitError),
        focused: document.activeElement ? document.activeElement.id : '',
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(info.fieldVisible, `${label}: campo dentro y sobre acciones`).toBe(true);
    expect(info.errorVisible, `${label}: error dentro y sobre acciones`).toBe(true);
    expect(info.hitField, `${label}: campo visible`).toBe('fTitle');
    expect(info.hitError, `${label}: aviso visible`).toBe(true);
    expect(info.focused, `${label}: foco en el campo`).toBe('fTitle');
    expect(info.overflow, `${label}: overflow`).toBeLessThanOrEqual(0);
    expect(await axeViolations(page), `${label}: axe`).toEqual([]);
    await page.locator('#cancelBtn').click();
    await page.waitForSelector('#blockDialog', { state: 'hidden' });
    if (config.zoom > 1) {
      await page.evaluate(() => {
        document.documentElement.style.zoom = '';
      });
    }
  }
});

test('P2-6 toast sticky: visible al guardar desde abajo, con solape transitorio de contenido y sin tapar cabecera ni CTA', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);
  await seedScrollableDay(page);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => window.scrollY), 'página con scroll real').toBeGreaterThan(400);

  await page.locator('.mobile-block').last().click();
  await page.waitForSelector('#blockDialog[open]');
  await page.locator('#fTitle').fill('Bloque 8 editado');
  await page.locator('#saveBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });
  const toast = page.locator('#toast');
  await expect(toast).toBeVisible();
  await expect(toast).toContainText('Bloque actualizado');
  await expect(toast).toHaveAttribute('role', 'status');

  const geometry = await page.evaluate(() => {
    const toastEl = document.querySelector('#toast');
    const rect = toastEl.getBoundingClientRect();
    const overlap = (a, b) =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const visibleControls = [...document.querySelectorAll('#addBtn, .mobile-add-btn, #emptyAddBtn')]
      .map((el) => ({ el, rect: el.getBoundingClientRect(), styles: getComputedStyle(el) }))
      .filter(
        ({ rect, styles }) =>
          styles.display !== 'none' &&
          styles.visibility !== 'hidden' &&
          rect.width > 0 &&
          rect.height > 0 &&
          rect.bottom > 0 &&
          rect.top < window.innerHeight,
      )
      .map(({ rect: box }) => ({ left: box.left, right: box.right, top: box.top, bottom: box.bottom }));
    const header = document
      .querySelector('.topbar')
      .getBoundingClientRect();
    const contentOverlaps = [...document.querySelectorAll('.mobile-block')]
      .map((el) => el.getBoundingClientRect())
      .filter((box) => box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < window.innerHeight)
      .filter((box) => overlap(rect, box)).length;
    return {
      position: getComputedStyle(toastEl).position,
      pointerEvents: getComputedStyle(toastEl).pointerEvents,
      scrollY: window.scrollY,
      toastBox: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
      viewport: { width: window.innerWidth, height: window.innerHeight },
      blockCtaOverlaps: visibleControls.filter((box) => overlap(rect, box)),
      headerOverlap: overlap(rect, header),
      contentOverlaps,
    };
  });
  expect(geometry.position, 'toast sticky').toBe('sticky');
  expect(geometry.pointerEvents, 'toast no bloquea interacción').toBe('none');
  expect(geometry.contentOverlaps, 'toast sticky con solape transitorio de contenido').toBeGreaterThan(0);
  expect(geometry.scrollY, 'scroll conservado').toBeGreaterThan(400);
  expect(geometry.toastBox.top, 'toast arriba visible').toBeGreaterThanOrEqual(0);
  expect(geometry.toastBox.left, 'toast izquierda visible').toBeGreaterThanOrEqual(0);
  expect(geometry.toastBox.bottom, 'toast abajo visible').toBeLessThanOrEqual(
    geometry.viewport.height,
  );
  expect(geometry.toastBox.right, 'toast derecha visible').toBeLessThanOrEqual(
    geometry.viewport.width,
  );
  expect(geometry.blockCtaOverlaps, 'toast sin tapar CTA visibles').toEqual([]);
  expect(geometry.headerOverlap, 'toast sin tapar cabecera').toBe(false);
  expect(await axeViolations(page), 'toast con scroll: axe').toEqual([]);
});

test('P2-7 «2 meses» resumen: 3 exámenes, rutina coherente y foco sin recorte', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);
  await seedExamOnlyMonths(page);
  await page.locator('#viewMonthsBtn').click();
  await expect(page.locator('.months-view')).toBeVisible();
  const summary = page.locator('.months-summary');
  await expect(summary).toBeVisible();

  // Up to 3 events in total: four exams and no sessions show three exams.
  const items = summary.locator('.months-summary-item');
  expect(await items.count(), 'resumen completa 3').toBe(3);
  expect(await summary.locator('.months-summary-item--exam').count(), '3 exámenes').toBe(3);
  expect(await summary.locator('.months-summary-item--plan').count(), 'sin sesiones').toBe(0);
  await expect(summary).toContainText('Y 1 evento más en el calendario.');

  // Routine key and routine markers use the same neutral ink.
  const routine = await page.evaluate(() => {
    const key = document.querySelector('.months-key--routine');
    const dots = [...document.querySelectorAll('.month-routine .legend-dot')];
    return {
      key: getComputedStyle(key).backgroundColor,
      dots: dots.map((dot) => getComputedStyle(dot).backgroundColor),
    };
  });
  expect(routine.dots.length, 'marcas de rutina visibles').toBeGreaterThan(0);
  expect(routine.key, 'clave de rutina con color').not.toBe('rgba(0, 0, 0, 0)');
  expect(
    new Set([routine.key, ...routine.dots]).size,
    'clave y marcas de rutina con la misma tinta',
  ).toBe(1);

  // Focus ring is not clipped by the summary panel.
  await page.locator('.month-day:not([tabindex="-1"])').last().focus();
  await page.keyboard.press('Tab');
  await expect(items.first()).toBeFocused();
  const focus = await summaryRingInfo(items.first());
  expect(focus.focusVisible, 'foco visible por teclado').toBe(true);
  expect(focus.outline, 'anillo de foco de 3 px').toMatch(/^3px solid rgb\(/);
  expect(focus.offset, 'offset de foco').toBe('2px');
  expect(focus.listOverflow, 'lista sin recorte').not.toBe('hidden');
  expect(focus.clippedAncestors, 'ningún ancestro (incluido scroll auto) recorta el anillo').toEqual([]);
  expect(await axeViolations(page), 'resumen 3 exámenes: axe').toEqual([]);
});

test('P2-7 resumen «2 meses»: anillo de foco completo dentro del scroller a 390/320/160', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 160, height: 284 },
  ]) {
    const label = `${viewport.width}px`;
    await page.setViewportSize(viewport);
    await freshPage(page);
    await seedTwoMonthEvents(page);
    await page.locator('#viewMonthsBtn').click();
    await expect(page.locator('.months-view')).toBeVisible();
    const summary = page.locator('.months-summary');
    await expect(summary).toBeVisible();
    await page.locator('.month-day:not([tabindex="-1"])').last().focus();
    await page.keyboard.press('Tab');
    await expect(summary.locator('.months-summary-item').first()).toBeFocused();
    const focus = await summaryRingInfo(summary.locator('.months-summary-item').first());
    expect(focus.focusVisible, `${label}: foco visible`).toBe(true);
    expect(focus.outline, `${label}: anillo 3 px`).toMatch(/^3px solid rgb\(/);
    expect(focus.offset, `${label}: offset 2 px`).toBe('2px');
    expect(focus.clippedAncestors, `${label}: anillo dentro de todo scroller`).toEqual([]);
    expect(await axeViolations(page), `${label}: axe`).toEqual([]);
  }
});

test('P2-7 «2 meses» con CSS zoom 2 sobre 320/360: resumen dentro y sin recorte', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 360, height: 740 },
  ]) {
    const label = `${viewport.width}px zoom 2`;
    await page.setViewportSize(viewport);
    await freshPage(page);
    await seedTwoMonthEvents(page);
    await page.locator('#viewMonthsBtn').click();
    await expect(page.locator('.months-view')).toBeVisible();
    await page.evaluate(() => {
      document.documentElement.style.zoom = '2';
    });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const info = await page.evaluate(() => {
      const summary = document.querySelector('.months-summary');
      const summaryRect = summary.getBoundingClientRect();
      const list = summary.querySelector('.months-summary-list');
      const listRect = list.getBoundingClientRect();
      const items = [...summary.querySelectorAll('.months-summary-item')].map((item) => {
        const rect = item.getBoundingClientRect();
        return {
          left: rect.left,
          right: rect.right,
          scrollWidth: item.scrollWidth,
          clientWidth: item.clientWidth,
        };
      });
      const bodies = [...summary.querySelectorAll('.months-summary-body')].map((body) => {
        const rect = body.getBoundingClientRect();
        return {
          right: rect.right,
          scrollWidth: body.scrollWidth,
          clientWidth: body.clientWidth,
        };
      });
      return {
        viewportWidth: window.innerWidth,
        summary: {
          left: summaryRect.left,
          right: summaryRect.right,
          scrollWidth: summary.scrollWidth,
          clientWidth: summary.clientWidth,
        },
        listRight: listRect.right,
        items,
        bodies,
        pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(info.summary.left, `${label}: resumen izquierda`).toBeGreaterThanOrEqual(0);
    expect(info.summary.right, `${label}: resumen derecha`).toBeLessThanOrEqual(
      info.viewportWidth + 0.5,
    );
    expect(info.summary.scrollWidth, `${label}: resumen sin scroll interno`).toBeLessThanOrEqual(
      info.summary.clientWidth + 1,
    );
    expect(info.listRight, `${label}: lista derecha`).toBeLessThanOrEqual(info.viewportWidth + 0.5);
    for (const item of info.items) {
      expect(item.left, `${label}: item izquierda`).toBeGreaterThanOrEqual(-0.5);
      expect(item.right, `${label}: item derecha`).toBeLessThanOrEqual(info.viewportWidth + 0.5);
      expect(item.scrollWidth, `${label}: item sin recorte`).toBeLessThanOrEqual(item.clientWidth + 1);
    }
    for (const body of info.bodies) {
      expect(body.right, `${label}: texto dentro`).toBeLessThanOrEqual(info.viewportWidth + 0.5);
      expect(body.scrollWidth, `${label}: texto sin desborde`).toBeLessThanOrEqual(body.clientWidth + 1);
    }
    expect(info.pageOverflow, `${label}: overflow de página`).toBeLessThanOrEqual(0);
    expect(await axeViolations(page), `${label}: axe`).toEqual([]);
    await page.evaluate(() => {
      document.documentElement.style.zoom = '';
    });
  }
});

test('P2-7 pilas: dos clústeres en el mismo día se colocan a su hora al 100 % y 200 %', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await freshPage(page);
  await page.evaluate(() => {
    const active = localStorage.getItem('plan-estudio-active-profile-v1');
    const key = `plan-estudio-data-v1:${active}`;
    const data = JSON.parse(localStorage.getItem(key));
    const base = (overrides = {}) => ({
      id: `stack-${Math.random().toString(36).slice(2, 6)}`,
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
    data.subjectStyles = data.subjectStyles || {};
    data.blocks = [
      base({ id: 'cluster-a1', title: 'Clase de Matemáticas A', type: 'clase', subject: 'Matemáticas', start: '09:00', end: '10:00', location: 'Aula 1' }),
      base({ id: 'cluster-a2', title: 'Estudio de Física A', type: 'estudio', subject: 'Física', start: '09:00', end: '10:00', location: 'Biblioteca' }),
      base({ id: 'cluster-b1', title: 'Clase de Historia B', type: 'clase', subject: 'Historia', start: '14:00', end: '15:00', location: 'Aula 2' }),
      base({ id: 'cluster-b2', title: 'Estudio de Química B', type: 'estudio', subject: 'Química', start: '14:00', end: '15:00', location: 'Laboratorio' }),
    ];
    data.autoStudy.enabled = false;
    data.skippedAutoDates = [];
    data.skippedPlanSessions = [];
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload({ waitUntil: 'networkidle' });
  const dayColumn = page.locator('.day-col[data-day="2"]');
  await expect(dayColumn.locator('.block-stack')).toHaveCount(2);

  const readStacks = () =>
    page.evaluate(() => {
      const hourPx = parseFloat(
        getComputedStyle(document.querySelector('#calendar')).getPropertyValue('--hour-height'),
      );
      const startHour = Number(
        document.querySelector('.time-gutter .time-label').textContent.split(':')[0],
      );
      const col = document.querySelector('.day-col[data-day="2"]');
      const colTop = col.getBoundingClientRect().top;
      const stacks = [...col.querySelectorAll('.block-stack')].map((stack) => {
        const ids = [...stack.querySelectorAll('.block')].map((block) => block.dataset.blockId);
        const startMinutes = Math.min(
          ...ids.map((id) => (id.startsWith('cluster-a') ? 9 * 60 : 14 * 60)),
        );
        const expected = colTop + ((startMinutes - startHour * 60) / 60) * hourPx;
        const top = stack.getBoundingClientRect().top;
        return { ids, top, expected, delta: Math.abs(top - expected) };
      });
      return { hourPx, stacks };
    });

  const assertStacksAtTime = async (label) => {
    await expect
      .poll(
        async () => {
          const { stacks } = await readStacks();
          return stacks.length === 2 && stacks.every((stack) => stack.delta <= 1.25);
        },
        { timeout: 5000 },
      )
      .toBe(true);
    const { hourPx, stacks } = await readStacks();
    const first = stacks.find((stack) => stack.ids.some((id) => id.startsWith('cluster-a')));
    const second = stacks.find((stack) => stack.ids.some((id) => id.startsWith('cluster-b')));
    expect(first.delta, `${label}: pila 09:00 en su hora`).toBeLessThanOrEqual(1.25);
    expect(second.delta, `${label}: pila 14:00 en su hora`).toBeLessThanOrEqual(1.25);
    expect(first.top, `${label}: primera pila arriba`).toBeGreaterThan(0);
    expect(
      Math.abs(second.top - first.top - 5 * hourPx),
      `${label}: 5 horas de separación entre pilas`,
    ).toBeLessThanOrEqual(1.5);
  };

  await assertStacksAtTime('100 %');
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await assertStacksAtTime('200 %');
});

test('P2-7 bloque manual en pila conserva asa y se redimensiona', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 1200 });
  await freshPage(page);
  await seedLongOverlapWeek(page);
  await expect(page.locator('.block-stack .block--manual .block-resize-handle')).toHaveCount(3);
  const handle = page.locator('.block-stack [data-block-id="overlap-1"] .block-resize-handle');
  await expect(handle).toBeVisible();
  await handle.scrollIntoViewIfNeeded();
  const hourPx = await page.evaluate(() =>
    parseFloat(getComputedStyle(document.querySelector('#calendar')).getPropertyValue('--hour-height')),
  );
  const box = await handle.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + hourPx * 0.5, {
    steps: 6,
  });
  await page.mouse.up();
  const state = await page.evaluate(() => {
    const active = localStorage.getItem('plan-estudio-active-profile-v1');
    return JSON.parse(localStorage.getItem(`plan-estudio-data-v1:${active}`));
  });
  const block = state.blocks.find((item) => item.id === 'overlap-1');
  expect(block.end, 'redimensionado en pila suma 30 min').toBe('10:30');
  await expect(
    page.locator('.block-stack [data-block-id="overlap-1"] .block-resize-handle'),
  ).toBeVisible();
});

test('P2-7 contenido largo y solapes: columnas legibles, sin recortes y axe 0', async ({ page }) => {
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await freshPage(page);
    await seedLongOverlapWeek(page);
    await expect(page.locator('.day-col .block').first()).toBeVisible();
    const label = `${colorScheme} 1280`;

    const readBlocks = () =>
      page.evaluate(() => {
        const blocks = [...document.querySelectorAll('.day-col .block')].map((el) => {
          const box = el.getBoundingClientRect();
          const title = el.querySelector('.block-title');
          const titleBox = title.getBoundingClientRect();
          const meta = el.querySelector('.block-meta');
          const metaVisible = meta && getComputedStyle(meta).display !== 'none';
          const brokenWords = [];
          const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
          let textNode = null;
          while (walker.nextNode()) {
            if (walker.currentNode.nodeValue.trim()) {
              textNode = walker.currentNode;
              break;
            }
          }
          if (textNode) {
            const wordPattern = /\S+/g;
            let match = null;
            while ((match = wordPattern.exec(textNode.nodeValue))) {
              const range = document.createRange();
              range.setStart(textNode, match.index);
              range.setEnd(textNode, match.index + match[0].length);
              const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0);
              const overflows = rects.some(
                (rect) => rect.left < titleBox.left - 0.5 || rect.right > titleBox.right + 0.5,
              );
              if (rects.length > 1 || overflows) brokenWords.push(match[0]);
            }
          }
          return {
            id: el.dataset.blockId,
            day: el.closest('.day-col')?.dataset.day || '',
            title: title.textContent.trim(),
            ariaLabel: el.getAttribute('aria-label') || '',
            stacked: Boolean(el.closest('.block-stack')),
            brokenWords,
            box: { left: box.left, right: box.right, top: box.top, bottom: box.bottom },
            titleBox: { left: titleBox.left, right: titleBox.right, top: titleBox.top, bottom: titleBox.bottom },
            width: box.width,
            height: box.height,
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
            titleScrollWidth: title.scrollWidth,
            titleClientWidth: title.clientWidth,
            metaVisible,
            metaInside: !metaVisible || (() => {
              const r = meta.getBoundingClientRect();
              return r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5;
            })(),
            titleInside:
              titleBox.left >= box.left - 0.5 &&
              titleBox.right <= box.right + 0.5 &&
              titleBox.top >= box.top - 0.5 &&
              titleBox.bottom <= box.bottom + 0.5,
          };
        });
        const overlaps = [];
        for (let i = 0; i < blocks.length; i += 1) {
          for (let j = i + 1; j < blocks.length; j += 1) {
            const a = blocks[i];
            const b = blocks[j];
            if (a.day !== b.day) continue;
            const overlapX = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
            const overlapY = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
            if (overlapX > 0.05 && overlapY > 0.05) overlaps.push(`${a.id}/${b.id}`);
          }
        }
        const scroller = document.querySelector('.calendar-scroll');
        const scrollerRect = scroller.getBoundingClientRect();
        const dayColumns = [...document.querySelectorAll('.day-col')].map((day) => {
          const rect = day.getBoundingClientRect();
          return { left: rect.left, right: rect.right };
        });
        return {
          blocks,
          overlaps,
          dayColumns,
          stackCount: document.querySelectorAll('.block-stack').length,
          hourHeight: parseFloat(getComputedStyle(document.querySelector('#calendar')).getPropertyValue('--hour-height')),
          pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
          calendarOverflow: scroller.scrollWidth - scroller.clientWidth,
          scroller: { left: scrollerRect.left, right: scrollerRect.right },
          calendarAria: scroller.getAttribute('aria-label'),
        };
      });

    const desktop = await readBlocks();
    expect(desktop.pageOverflow, `${label}: overflow de página`).toBeLessThanOrEqual(0);
    expect(desktop.overlaps, `${label}: solapes`).toEqual([]);
    expect(desktop.hourHeight, `${label}: escala vertical contenida`).toBeLessThan(400);
    expect(desktop.calendarOverflow, `${label}: sin scroll horizontal interno al 100 %`).toBeLessThanOrEqual(0);
    expect(desktop.dayColumns.length, `${label}: 7 días`).toBe(7);
    for (const column of desktop.dayColumns) {
      expect(column.left, `${label}: día visible por la izquierda`).toBeGreaterThanOrEqual(
        desktop.scroller.left - 1,
      );
      expect(column.right, `${label}: día visible por la derecha`).toBeLessThanOrEqual(
        desktop.scroller.right + 1,
      );
    }
    expect(desktop.stackCount, `${label}: pila para bloques solapados`).toBeGreaterThan(0);
    expect(
      desktop.blocks.filter((block) => block.stacked).map((block) => block.id).sort(),
      `${label}: los tres bloques solapados comparten pila`,
    ).toEqual(['overlap-1', 'overlap-2', 'overlap-3']);
    expect(desktop.calendarAria, `${label}: región desplazable anunciada`).toMatch(/desplázate horizontalmente/);
    // Grid rules stay outside axe's background stack: zero-height boxes with a
    // 1 px pseudo-element line, even when wrapped text spans several rows.
    const dayLines = await page.evaluate(() =>
      [...document.querySelectorAll('.day-line')].map((line) => {
        const rule = getComputedStyle(line, '::before');
        return {
          height: line.getBoundingClientRect().height,
          ruleHeight: rule.height,
          ruleColor: rule.backgroundColor,
        };
      }),
    );
    expect(dayLines.length, `${label}: líneas de rejilla`).toBeGreaterThan(0);
    expect(
      dayLines.every(
        (line) =>
          line.height === 0 &&
          line.ruleHeight === '1px' &&
          line.ruleColor !== 'rgba(0, 0, 0, 0)',
      ),
      `${label}: líneas decorativas con caja de altura 0`,
    ).toBe(true);
    const ids = desktop.blocks.map((block) => block.id);
    for (const id of ['overlap-1', 'overlap-2', 'overlap-3', 'long-history', 'long-philosophy']) {
      expect(ids, `${label}: falta ${id}`).toContain(id);
    }
    for (const block of desktop.blocks) {
      expect(block.width, `${label}: «${block.title}» estrecho`).toBeGreaterThanOrEqual(64);
      expect(block.scrollHeight, `${label}: «${block.title}» recortado`).toBeLessThanOrEqual(
        block.clientHeight + 1,
      );
      expect(block.titleScrollWidth, `${label}: título desborda`).toBeLessThanOrEqual(
        block.titleClientWidth + 1,
      );
      expect(block.titleInside, `${label}: título fuera del bloque`).toBe(true);
      expect(block.metaInside, `${label}: meta fuera del bloque`).toBe(true);
      expect(block.brokenWords, `${label}: palabras partidas en «${block.title}»`).toEqual([]);
      expect(block.ariaLabel, `${label}: nombre accesible incompleto`).toContain(block.title);
    }
    expect(await axeViolations(page), `${label}: axe`).toEqual([]);

    // 200 % text size keeps the same guarantees without overlaps or clipping.
    const hourHeightValue = () =>
      page.evaluate(() =>
        parseFloat(
          getComputedStyle(document.querySelector('#calendar')).getPropertyValue('--hour-height'),
        ),
      );
    const initialHour = await hourHeightValue();
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await expect.poll(hourHeightValue, { timeout: 5000 }).toBeGreaterThan(initialHour);
    const zoomed = await readBlocks();
    expect(zoomed.pageOverflow, `${label} 200 %: overflow`).toBeLessThanOrEqual(0);
    expect(zoomed.overlaps, `${label} 200 %: solapes`).toEqual([]);
    expect(zoomed.calendarAria, `${label} 200 %: scroll anunciado`).toMatch(/desplázate horizontalmente/);
    for (const block of zoomed.blocks) {
      expect(block.width, `${label} 200 %: ancho`).toBeGreaterThanOrEqual(64);
      expect(block.scrollHeight, `${label} 200 %: recorte`).toBeLessThanOrEqual(
        block.clientHeight + 1,
      );
      expect(block.titleInside, `${label} 200 %: título fuera`).toBe(true);
      expect(block.metaInside || !block.metaVisible, `${label} 200 %: meta fuera`).toBe(true);
      expect(block.brokenWords, `${label} 200 %: palabras partidas en «${block.title}»`).toEqual([]);
    }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
  }

  // Mobile agenda: long titles, notes and five subjects flow without clipping.
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 568 });
  await freshPage(page);
  await seedLongOverlapWeek(page);
  await page.locator('.mobile-day-tab').nth(1).click();
  const mobile = await page.evaluate(() => {
    const blocks = [...document.querySelectorAll('.mobile-block')];
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      blocks: blocks.map((el) => {
        const box = el.getBoundingClientRect();
        const title = el.querySelector('.mobile-block-title').getBoundingClientRect();
        return {
          width: box.width,
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
          titleInside: title.left >= box.left - 0.5 && title.right <= box.right + 0.5 && title.bottom <= box.bottom + 0.5,
          aria: el.getAttribute('aria-label') || '',
        };
      }),
    };
  });
  expect(mobile.overflow, 'móvil: overflow').toBeLessThanOrEqual(0);
  expect(mobile.blocks.length).toBeGreaterThanOrEqual(3);
  for (const block of mobile.blocks) {
    expect(block.width, 'móvil: bloque ancho').toBeGreaterThanOrEqual(240);
    expect(block.scrollHeight, 'móvil: bloque recortado').toBeLessThanOrEqual(block.clientHeight + 2);
    expect(block.titleInside, 'móvil: título fuera').toBe(true);
  }
  expect(await axeViolations(page), 'móvil 320: axe').toEqual([]);
});

test('P2-7 «2 meses» móvil: formas además de color, resumen y scroll anunciado', async ({ page }) => {
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await freshPage(page);
    await seedTwoMonthEvents(page);
    await page.locator('#viewMonthsBtn').click();
    await expect(page.locator('.months-view')).toBeVisible();
    const label = `${colorScheme} 390`;

    const shapes = await page.evaluate(() => {
      const read = (selector) => {
        const el = document.querySelector(selector);
        const styles = getComputedStyle(el);
        return {
          width: el.getBoundingClientRect().width,
          radius: styles.borderRadius,
          borderTopWidth: styles.borderTopWidth,
          background: styles.backgroundColor,
          transform: styles.transform,
        };
      };
      return { exam: read('.month-event--exam'), plan: read('.month-event--plan') };
    });
    expect(shapes.exam.background, `${label}: examen relleno`).not.toBe('rgba(0, 0, 0, 0)');
    expect(shapes.exam.transform, `${label}: examen en rombo`).not.toBe('none');
    expect(shapes.exam.radius, `${label}: examen sin círculo`).toBe('0px');
    expect(shapes.plan.background, `${label}: sesión en anillo`).toBe('rgba(0, 0, 0, 0)');
    expect(shapes.plan.borderTopWidth, `${label}: sesión con borde`).toBe('2px');
    expect(shapes.plan.transform, `${label}: sesión sin rotar`).toBe('none');
    expect(shapes.exam.width, `${label}: punto de examen visible`).toBeGreaterThanOrEqual(9);
    expect(shapes.plan.width, `${label}: punto de sesión visible`).toBeGreaterThanOrEqual(9);

    const summary = page.locator('.months-summary');
    await expect(summary, label).toBeVisible();
    await expect(summary.getByRole('heading', { name: 'Próximos exámenes y sesiones' })).toBeVisible();
    const items = summary.locator('.months-summary-item');
    expect(await items.count(), `${label}: resumen máx. 3`).toBeLessThanOrEqual(3);
    expect(await items.count(), `${label}: resumen con eventos`).toBeGreaterThan(0);
    expect(await summary.locator('.months-summary-item--exam').count(), `${label}: exámenes en resumen`).toBeGreaterThan(0);
    expect(await summary.locator('.months-summary-item--plan').count(), `${label}: sesiones en resumen`).toBeGreaterThan(0);
    await expect(summary, `${label}: título propio del examen`).toContainText('Parcial de Historia');
    for (const text of await items.allTextContents()) {
      expect(text, `${label}: resumen con tipo y fecha`).toMatch(/Examen|Sesión de estudio/);
      expect(text).toMatch(/\d{1,2}:\d{2}/);
    }
    await expect(
      page.locator('.month-day[data-date="2026-12-23"]'),
      `${label}: día con examen anunciado`,
    ).toHaveAttribute('aria-label', /1 examen/);
    await expect(
      page.locator('.month-day[data-date="2026-12-22"]'),
      `${label}: día con sesiones anunciadas`,
    ).toHaveAttribute('aria-label', /\d+ sesiones? de estudio/);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      `${label}: overflow horizontal`,
    ).toBeLessThanOrEqual(0);
    await expect(page.locator('#mobileScrollHint'), `${label}: pista sin scroll a 390`).toBeHidden();
    expect(await axeViolations(page), `${label}: axe`).toEqual([]);

    // The summary items open the exam card / jump to the session week.
    await items.first().click();
    const examButton = page.locator('.months-summary-item--exam').first();
    if (await page.locator('#blockDialog[open]').count()) {
      await page.locator('#cancelBtn').click();
      await page.waitForSelector('#blockDialog', { state: 'hidden' });
    } else {
      await expect(page.locator('.mobile-week')).toBeVisible();
      await page.locator('#viewMonthsBtn').click();
      await expect(page.locator('.months-view')).toBeVisible();
    }
    await examButton.click();
    await page.waitForSelector('#blockDialog[open]');
    await expect(page.locator('#fTitle')).toHaveValue(/Examen de/);
    await page.locator('#cancelBtn').click();
    await page.waitForSelector('#blockDialog', { state: 'hidden' });
    const planItem = page.locator('.months-summary-item--plan').first();
    const planDate = await planItem.getAttribute('data-plan-date');
    await planItem.click();
    await expect(page.locator('.mobile-week')).toBeVisible();
    await expect(
      page.locator(`.mobile-day-tab[data-mobile-date="${planDate}"]`),
    ).toHaveAttribute('aria-selected', 'true');
  }

  // 320 px: the month grid scrolls with hint and aria label; the summary stays in view.
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 568 });
  await freshPage(page);
  await seedTwoMonthEvents(page);
  await page.locator('#viewMonthsBtn').click();
  await expect(page.locator('.months-view')).toBeVisible();
  const narrow = await page.evaluate(() => {
    const scroller = document.querySelector('.calendar-scroll');
    const hint = document.querySelector('#mobileScrollHint');
    const summary = document.querySelector('.months-summary').getBoundingClientRect();
    const title = document.querySelector('.month-title').getBoundingClientRect();
    return {
      sw: scroller.scrollWidth,
      cw: scroller.clientWidth,
      hintVisible: !hint.hidden && getComputedStyle(hint).display !== 'none',
      hintText: hint.textContent.replace(/\s+/g, ' ').trim(),
      aria: scroller.getAttribute('aria-label'),
      summaryLeft: summary.left,
      summaryRight: summary.right,
      summaryWidth: summary.width,
      titleOutside: title.left < scroller.getBoundingClientRect().left,
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  expect(narrow.sw, '320: scroll interno real').toBeGreaterThan(narrow.cw);
  expect(narrow.hintVisible, '320: pista visible').toBe(true);
  expect(narrow.hintText).toContain('Desliza para ver el domingo');
  expect(narrow.aria).toMatch(/desplázate horizontalmente/);
  expect(narrow.pageOverflow, '320: overflow de página').toBeLessThanOrEqual(0);
  expect(narrow.titleOutside, '320: título fuera del scroll').toBe(false);
  expect(narrow.summaryLeft).toBeGreaterThanOrEqual(0);
  expect(narrow.summaryRight).toBeLessThanOrEqual(320);
  expect(narrow.summaryWidth).toBeGreaterThan(240);
  // Even after scrolling the grid to Sunday the summary stays inside the viewport.
  await page.locator('.calendar-scroll').evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
  });
  const afterScroll = await page.locator('.months-summary').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right };
  });
  expect(afterScroll.left).toBeGreaterThanOrEqual(0);
  expect(afterScroll.right).toBeLessThanOrEqual(320);
  expect(await axeViolations(page), '320: axe').toEqual([]);
});

test('P2-8 sistema de forma: 4 radios, 2 sombras, 1 degradado, sin píldoras decorativas y foco único', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await freshPage(page);

  const css = await (await page.request.get('./styles.css')).text();
  const radiusDeclarations = [...css.matchAll(/border-radius:\s*([^;]+);/g)].map((match) =>
    match[1].trim(),
  );
  const allowedRadius = new Set([
    '0',
    '50%',
    '999px',
    'var(--radius-sm)',
    'var(--radius-md)',
    'var(--radius-lg)',
    'var(--radius-xl)',
    'var(--radius-md) var(--radius-md) 0 0',
    '0 0 var(--radius-md) var(--radius-md)',
    'var(--radius-xl) var(--radius-xl) 0 0',
  ]);
  expect(
    [...new Set(radiusDeclarations)].filter((value) => !allowedRadius.has(value)),
    'radios fuera de la escala',
  ).toEqual([]);
  const radiusTokens = new Set(
    radiusDeclarations.filter((value) => /^var\(--radius-[a-z]+\)$/.test(value)),
  );
  expect(radiusTokens, 'cuatro tokens de radio').toEqual(
    new Set([
      'var(--radius-sm)',
      'var(--radius-md)',
      'var(--radius-lg)',
      'var(--radius-xl)',
    ]),
  );

  const shadows = [...css.matchAll(/box-shadow:\s*([^;]+);/g)].map((match) => match[1].trim());
  const shadowsWithoutPrint = shadows.filter((value) => value !== 'none');
  expect(new Set(shadowsWithoutPrint), 'solo dos sombras funcionales').toEqual(
    new Set(['var(--shadow-card)', 'var(--shadow-modal)']),
  );

  const gradients = css.match(/gradient\(/g) || [];
  expect(gradients.length, 'un único degradado funcional (rayado auto)').toBe(1);
  expect(css).toMatch(/repeating-linear-gradient/);

  const tokens = await page.evaluate(() => {
    const styles = getComputedStyle(document.documentElement);
    const radius = Object.fromEntries(
      ['sm', 'md', 'lg', 'xl'].map((name) => [`--radius-${name}`, styles.getPropertyValue(`--radius-${name}`).trim()]),
    );
    const space = Object.fromEntries(
      ['1', '2', '3', '4', '6', '8'].map((name) => [`--space-${name}`, styles.getPropertyValue(`--space-${name}`).trim()]),
    );
    const auto = document.querySelector('.block--auto');
    return {
      radius,
      space,
      bodyBg: getComputedStyle(document.body).backgroundImage,
      brandBg: getComputedStyle(document.querySelector('.brand-mark')).backgroundImage,
      dayBg: getComputedStyle(document.querySelector('.day-col')).backgroundImage,
      autoBg: auto ? getComputedStyle(auto).backgroundImage : '',
      profileRadius: getComputedStyle(document.querySelector('#profileMenuBtn')).borderRadius,
      shareRadius: getComputedStyle(document.querySelector('#sharePlanBtn')).borderRadius,
      pillRadius: getComputedStyle(document.querySelector('.count-badge')).borderRadius,
      switchRadius: getComputedStyle(document.querySelector('.switch-track')).borderRadius,
      toastRadius: getComputedStyle(document.querySelector('#toast')).borderRadius,
    };
  });
  expect(tokens.radius).toEqual({
    '--radius-sm': '8px',
    '--radius-md': '12px',
    '--radius-lg': '16px',
    '--radius-xl': '20px',
  });
  expect(tokens.space).toEqual({
    '--space-1': '4px',
    '--space-2': '8px',
    '--space-3': '12px',
    '--space-4': '16px',
    '--space-6': '24px',
    '--space-8': '32px',
  });
  expect(tokens.bodyBg, 'body sin degradado decorativo').toBe('none');
  expect(tokens.brandBg, 'marca sin degradado').toBe('none');
  expect(tokens.dayBg, 'rejilla con líneas, no degradado').toBe('none');
  expect(tokens.autoBg, 'rayado funcional del bloque auto').toContain('repeating-linear-gradient');
  expect(tokens.profileRadius, 'perfil sin píldora decorativa').toBe('12px');
  expect(tokens.shareRadius, 'compartir sin píldora decorativa').toBe('12px');
  expect(tokens.toastRadius, 'aviso sin píldora').toBe('12px');
  expect(tokens.pillRadius, 'contador en píldora').toBe('999px');
  expect(tokens.switchRadius, 'interruptor en píldora').toBe('999px');

  // A single 3 px focus outline: the field border keeps its resting colour.
  await page.locator('#addBtn').click();
  await page.waitForSelector('#blockDialog[open]');
  await page.locator('#fTitle').focus();
  const fieldFocus = await page.locator('#fTitle').evaluate((el) => {
    const styles = getComputedStyle(el);
    return {
      outline: `${styles.outlineWidth} ${styles.outlineStyle} ${styles.outlineColor}`,
      offset: styles.outlineOffset,
      borderTop: styles.borderTopColor,
      shadow: styles.boxShadow,
    };
  });
  expect(fieldFocus).toEqual({
    outline: PROJECT_RING,
    offset: '2px',
    borderTop: 'rgb(211, 200, 181)',
    shadow: 'none',
  });
  await page.locator('#fStart').focus();
  const timeFocus = await page.locator('#fStart').evaluate((el) => {
    const styles = getComputedStyle(el);
    return {
      outline: `${styles.outlineWidth} ${styles.outlineStyle} ${styles.outlineColor}`,
      borderTop: styles.borderTopColor,
      shadow: styles.boxShadow,
    };
  });
  expect(timeFocus).toEqual({
    outline: PROJECT_RING,
    borderTop: 'rgb(211, 200, 181)',
    shadow: 'none',
  });
  await page.locator('#cancelBtn').click();
  await page.waitForSelector('#blockDialog', { state: 'hidden' });

  await page.locator('#searchInput').focus();
  const searchFocus = await page.locator('.filter-search').evaluate((el) => {
    const styles = getComputedStyle(el);
    return {
      outline: `${styles.outlineWidth} ${styles.outlineStyle} ${styles.outlineColor}`,
      borderTop: styles.borderTopColor,
    };
  });
  expect(searchFocus).toEqual({
    outline: PROJECT_RING,
    borderTop: 'rgb(211, 200, 181)',
  });

  // Subjects: rows with dividers inside one panel, not nested cards.
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);
  await page.evaluate(() => {
    const active = localStorage.getItem('plan-estudio-active-profile-v1');
    const key = `plan-estudio-data-v1:${active}`;
    const data = JSON.parse(localStorage.getItem(key));
    data.blocks.push({
      id: 'p2-chemistry',
      title: 'Repaso de Química',
      type: 'estudio',
      subject: 'Química',
      day: 3,
      start: '10:00',
      end: '11:00',
      location: '',
      notes: '',
      date: '',
      studyHours: null,
      seriesId: '',
      reminderMinutes: null,
      studyWindowStart: '',
      studyWindowEnd: '',
      maxDailyMinutes: null,
    });
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.filters-summary').click();
  await page.locator('#subjectsBtn').click();
  await page.waitForSelector('#subjectsDialog[open]');
  const subjects = await page.evaluate(() => {
    const list = document.querySelector('.subjects-list');
    const rows = [...document.querySelectorAll('.subject-row')];
    const listStyle = getComputedStyle(list);
    const firstStyle = getComputedStyle(rows[0]);
    const lastStyle = getComputedStyle(rows.at(-1));
    return {
      count: rows.length,
      listBorder: listStyle.borderTopWidth,
      listRadius: listStyle.borderTopLeftRadius,
      firstBorderTop: firstStyle.borderTopWidth,
      firstBorderBottom: firstStyle.borderBottomWidth,
      lastBorderBottom: lastStyle.borderBottomWidth,
      rowRadius: firstStyle.borderTopLeftRadius,
      rowBackground: firstStyle.backgroundColor,
    };
  });
  expect(subjects.count, 'dos materias').toBeGreaterThanOrEqual(2);
  expect(subjects.listBorder).toBe('1px');
  expect(subjects.listRadius).toBe('12px');
  expect(subjects.firstBorderTop).toBe('0px');
  expect(subjects.firstBorderBottom).toBe('1px');
  expect(subjects.lastBorderBottom).toBe('0px');
  expect(subjects.rowRadius).toBe('0px');
  expect(subjects.rowBackground).toBe('rgba(0, 0, 0, 0)');
  expect(await axeViolations(page), 'materias').toEqual([]);
});

test('P2 lows: orden de la barra lateral, escala vertical reversible y zoom CSS sin inflar', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await freshPage(page);
  const mobileOrder = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.sidebar .card')];
    return {
      dom: cards.map((card) => card.className.split(' ').find((name) => name.endsWith('-card'))),
      tops: cards
        .map((card) => ({
          name: card.className.split(' ').find((item) => item.endsWith('-card')),
          top: card.getBoundingClientRect().top,
        }))
        .sort((a, b) => a.top - b.top)
        .map((item) => item.name),
    };
  });
  expect(mobileOrder.dom).toEqual(['auto-card', 'exams-card', 'plan-card']);
  expect(mobileOrder.tops).toEqual(mobileOrder.dom);

  // Same DOM and visual order on desktop, and Tab follows it without jumping.
  await page.setViewportSize({ width: 1280, height: 800 });
  const desktopOrder = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.sidebar .card')];
    return {
      dom: cards.map((card) => card.className.split(' ').find((name) => name.endsWith('-card'))),
      tops: cards
        .map((card) => ({
          name: card.className.split(' ').find((item) => item.endsWith('-card')),
          top: card.getBoundingClientRect().top,
        }))
        .sort((a, b) => a.top - b.top)
        .map((item) => item.name),
    };
  });
  expect(desktopOrder.dom).toEqual(['auto-card', 'exams-card', 'plan-card']);
  expect(desktopOrder.tops).toEqual(desktopOrder.dom);
  await page.locator('#autoEnabled').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#autoSubject')).toBeFocused();
  await page.locator('#addExamBtn').focus();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#autoEnd')).toBeFocused();

  const hourHeight = () =>
    page.evaluate(() =>
      getComputedStyle(document.querySelector('#calendar')).getPropertyValue('--hour-height').trim(),
    );
  const initialHour = await hourHeight();
  const growthStyle = await page.addStyleTag({
    content: '.block-title { font-size: 48px !important; }',
  });
  await expect.poll(hourHeight, { timeout: 5000 }).not.toBe(initialHour);
  const enlargedHour = await hourHeight();
  expect(parseFloat(enlargedHour)).toBeGreaterThan(parseFloat(initialHour));
  await growthStyle.evaluate((el) => el.remove());
  await expect.poll(hourHeight, { timeout: 5000 }).toBe(initialHour);

  // 200 % root text may widen the rem grid or grow the hour scale depending on
  // font metrics; either way blocks stay readable and the scale returns on reset.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await expect
    .poll(async () => parseFloat(await hourHeight()) >= parseFloat(initialHour), { timeout: 5000 })
    .toBe(true);
  const clippedAt200 = await page.evaluate(() =>
    [...document.querySelectorAll('.day-col .block')].some(
      (block) => block.scrollHeight > block.clientHeight + 1,
    ),
  );
  expect(clippedAt200, 'bloques sin recorte al 200 %').toBe(false);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
  await expect.poll(hourHeight, { timeout: 5000 }).toBe(initialHour);

  await page.evaluate(() => {
    document.documentElement.style.zoom = '2';
  });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  expect(await hourHeight(), 'zoom CSS no infla --hour-height').toBe(initialHour);
  await page.evaluate(() => {
    document.documentElement.style.zoom = '';
  });
});

test('P2 lows 1280 texto 200 %: sidebar sin palabras partidas, plan vacío entero y #planList enfocable', async ({
  page,
}) => {
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await freshPage(page);
    const label = `${colorScheme} 1280`;
    const desktopSidebar = await page.locator('.sidebar').evaluate((el) => el.getBoundingClientRect().width);
    expect(desktopSidebar, `${label}: sidebar 288 px al 100 %`).toBeCloseTo(288, 0);

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );

    const sidebar = await page.evaluate(() => {
      const root = document.querySelector('.sidebar');
      const rootRect = root.getBoundingClientRect();
      const brokenWords = [];
      const overflowing = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (!node.nodeValue.trim()) continue;
        const el = node.parentElement;
        if (!el || el.closest('[hidden]') || el.closest('[aria-hidden="true"]')) continue;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const wordPattern = /\S+/g;
        let match;
        while ((match = wordPattern.exec(node.nodeValue))) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
          if (rects.length > 1) brokenWords.push({ word: match[0], cls: el.className || el.tagName });
          if (rects.some((rect) => rect.left < rootRect.left - 0.5 || rect.right > rootRect.right + 0.5)) {
            overflowing.push({ word: match[0], cls: el.className || el.tagName });
          }
        }
      }
      const planList = document.querySelector('#planList');
      const listRect = planList.getBoundingClientRect();
      const emptyP = planList.querySelector('.plan-empty p');
      const emptyRect = emptyP?.getBoundingClientRect();
      return {
        sidebarWidth: rootRect.width,
        brokenWords,
        overflowing,
        pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
        cardsClipX: [...root.querySelectorAll('.card')].some(
          (card) => card.scrollWidth > card.clientWidth + 1,
        ),
        planList: {
          role: planList.getAttribute('role'),
          ariaLabel: planList.getAttribute('aria-label'),
          tabIndex: planList.tabIndex,
          clientHeight: planList.clientHeight,
          scrollHeight: planList.scrollHeight,
          overflowY: getComputedStyle(planList).overflowY,
          text: planList.innerText.replace(/\s+/g, ' ').trim(),
          emptyInside: Boolean(
            emptyRect &&
              emptyRect.left >= listRect.left - 0.5 &&
              emptyRect.right <= listRect.right + 0.5 &&
              emptyRect.top >= listRect.top - 0.5 &&
              emptyRect.bottom <= listRect.bottom + 0.5,
          ),
        },
      };
    });

    expect(sidebar.sidebarWidth, `${label} 200 %: sidebar acompaña al texto`).toBeGreaterThan(480);
    expect(sidebar.brokenWords, `${label} 200 %: palabras partidas en sidebar`).toEqual([]);
    expect(sidebar.overflowing, `${label} 200 %: texto fuera de la sidebar`).toEqual([]);
    expect(sidebar.cardsClipX, `${label} 200 %: tarjeta recorta en horizontal`).toBe(false);
    expect(sidebar.pageOverflow, `${label} 200 %: overflow de página`).toBeLessThanOrEqual(0);
    expect(sidebar.planList.role, `${label} 200 %: región con rol`).toBe('region');
    expect(sidebar.planList.ariaLabel, `${label} 200 %: región con nombre`).toBeTruthy();
    expect(sidebar.planList.tabIndex, `${label} 200 %: región enfocable`).toBe(0);
    expect(sidebar.planList.text, `${label} 200 %: mensaje completo`).toContain(
      'Añade un examen con fecha y calcularemos cuándo estudiar según tus huecos libres.',
    );
    expect(sidebar.planList.emptyInside, `${label} 200 %: mensaje vacío dentro`).toBe(true);
    expect(sidebar.planList.scrollHeight, `${label} 200 %: plan vacío sin recorte`).toBeLessThanOrEqual(
      sidebar.planList.clientHeight + 1,
    );

    // Keyboard reaches the scroll region and shows the project focus ring.
    await page.locator('#addExamBtn').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#planList'), `${label} 200 %: foco por teclado`).toBeFocused();
    const ring = await page.locator('#planList').evaluate((el) => {
      const styles = getComputedStyle(el);
      return {
        width: styles.outlineWidth,
        style: styles.outlineStyle,
        offset: styles.outlineOffset,
        color: styles.outlineColor,
      };
    });
    expect(ring.width, `${label} 200 %: anillo 3 px`).toBe('3px');
    expect(ring.style, `${label} 200 %: anillo sólido`).toBe('solid');
    expect(ring.offset, `${label} 200 %: offset 2 px`).toBe('2px');
    expect(ring.color, `${label} 200 %: anillo visible`).not.toBe('rgba(0, 0, 0, 0)');
    expect(await axeViolations(page), `${label} 200 %: axe`).toEqual([]);

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
  }
});
