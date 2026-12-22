import { expect } from '@playwright/test';

// Shared E2E helpers. Pages run on a fixed clock (Tuesday 22 Dec 2026, 09:00) in
// the Europe/Madrid timezone set in playwright.config.js, so study plans and
// dates are the same whatever the real date, hour or machine timezone.
export const FIXED_NOW = new Date('2026-12-22T09:00:00+01:00');
const TODAY_ISO = '2026-12-22';

export function isoPlusDays(days) {
  const date = new Date(`${TODAY_ISO}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function futureWeekdayISO(targetJsDay, minDays = 5) {
  const todayJsDay = new Date(`${TODAY_ISO}T00:00:00Z`).getUTCDay();
  let delta = (targetJsDay - todayJsDay + 7) % 7;
  while (delta < minDays) delta += 7;
  return isoPlusDays(delta);
}

export async function freshPage(page) {
  await page.clock.install({ time: FIXED_NOW });
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
}

export async function readActiveState(page) {
  return page.evaluate(() => {
    const activeId = localStorage.getItem('plan-estudio-active-profile-v1');
    return JSON.parse(localStorage.getItem('plan-estudio-data-v1:' + activeId));
  });
}

// Plan actions report in the open exam card's status region: announced, visible
// on top of the modal card and not duplicated by the page's toast behind it.
export async function expectCardStatus(page, text) {
  const status = page.locator('#blockDialog').getByRole('status');
  await expect(status).toContainText(text);
  await expect(status).toHaveAttribute('aria-live', 'polite');
  await status.scrollIntoViewIfNeeded();
  const onTop = await status.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  });
  expect(onTop, 'estado del plan tapado').toBe(true);
  await expect(page.locator('#toast')).not.toContainText(text);
}
