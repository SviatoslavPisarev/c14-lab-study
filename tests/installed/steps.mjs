// What a learner does, for an app that Playwright can reach.
import { expect } from '@playwright/test';
const go = (page, hash) => page.evaluate(h => { location.hash = h; }, hash), shot = (page, name) => page.screenshot({ path: `shots/${name}.png` });

export async function learn(page, videos) {
  console.log('address', page.url(), 'secure', await page.evaluate(() => isSecureContext)); await shot(page, 'home');
  await go(page, '#lesson-4-1'); await page.getByRole('button', { name: 'Mark as read' }).click(); await expect(page.getByText('Marked as read')).toBeVisible();
  for (const q of await page.locator('.question').all()) { await q.locator('.option').first().click(); await expect(q.locator('.why')).toHaveCount(4); }
  await expect(page.getByText('This lesson is complete.')).toBeVisible(); await shot(page, 'lesson');
  if (videos) {
    await go(page, '#ch4'); await page.getByRole('button', { name: /^Save \d+ videos/ }).click(); await expect(page.getByText('are saved on this device')).toBeVisible({ timeout: 60000 }); await shot(page, 'saved');
    await go(page, '#lesson-4-1'); await page.locator('video').evaluate(async v => { v.muted = true; await v.play(); });
    await expect.poll(() => page.locator('video').evaluate(v => v.currentTime), { timeout: 20000 }).toBeGreaterThan(2);
    const v = await page.locator('video').evaluate(v => ({ src: v.currentSrc.slice(0, 5), seconds: v.duration, width: v.videoWidth, error: v.error?.message })); console.log('saved video', v); expect(v.src).toBe('blob:'); await shot(page, 'video');
  }
  await go(page, '#progress'); await page.getByRole('button', { name: 'Copy as text' }).click(); await expect(page.getByText('Copied. Paste it')).toBeVisible();
  await page.getByRole('button', { name: 'Share progress' }).click(); await expect(page.getByRole('button', { name: 'Save picture' })).toBeVisible(); console.log('share menu', await page.getByRole('button', { name: 'Share', exact: true }).isVisible()); await shot(page, 'share'); await page.keyboard.press('Escape');
  await go(page, '#exam'); await page.getByRole('button', { name: 'Start the exam' }).click(); await page.locator('.option').first().click(); await shot(page, 'exam');
}
export async function after(page, videos) {
  await expect(page.getByRole('link', { name: /Continue the exam/ })).toBeVisible(); await go(page, '#lesson-4-1'); await expect(page.getByText('This lesson is complete.')).toBeVisible();
  if (videos) { await go(page, '#ch4'); await expect(page.getByText('are saved on this device')).toBeVisible(); }
  await shot(page, 'after-restart');
}
