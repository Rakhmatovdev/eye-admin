import { test, expect } from '@playwright/test';

async function login(page: import('@playwright/test').Page) {
  await page.goto('/login');
  const emailInput = page.locator('input[type="email"]');
  await emailInput.waitFor({ state: 'visible', timeout: 30_000 });
  await emailInput.fill('admin@platform.io');
  await page.locator('input[type="password"]').fill('Admin123!');
  await page.locator('button[type="submit"]').click();
  await page.waitForURL('**/dashboard', { timeout: 15_000 });
}

// Kamchilik #8 (docs/02-KAMCHILIKLAR.md): a memory-usage chart tooltip was
// once found visible in a smoke-test screenshot without anyone hovering.
// `<Tooltip active={...}>` in src/pages/Monitoring.tsx is now driven from
// real onMouseEnter/onMouseLeave state instead of Recharts' own internal
// isTooltipActive tracking (a known Recharts footgun: any new `data` array
// reference can make it re-derive stale tooltip state) — this test is a
// regression guard for that explicit control, not a reproduction of the
// original screenshot (extensive hover/leave stress-cycling across real
// history-refetch boundaries, with and without this fix, never reproduced a
// tooltip appearing without an active hover — see the closed-item writeup
// for this kamchilik for the full account).
test('monitoring chart tooltip only shows while actively hovering', async ({ page }) => {
  await login(page);
  await page.goto('/monitoring');
  await page.waitForURL('**/monitoring');

  const chart = page.locator('.recharts-wrapper').first();
  await expect(chart).toBeVisible({ timeout: 15_000 });
  const tooltip = page.locator('.recharts-tooltip-wrapper').first();

  // Not hovering initially: hidden.
  await expect(tooltip).toHaveCSS('visibility', 'hidden');

  // Hovering shows it.
  const box = await chart.boundingBox();
  if (!box) throw new Error('chart has no bounding box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(tooltip).toHaveCSS('visibility', 'visible', { timeout: 5_000 });

  // Moving away hides it again.
  await page.mouse.move(box.x - 50, box.y - 50);
  await expect(tooltip).toHaveCSS('visibility', 'hidden', { timeout: 5_000 });

  await page.screenshot({ path: 'test-results/screens/monitoring-tooltip.png', fullPage: true });
});
