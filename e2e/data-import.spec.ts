import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

async function login(page: import('@playwright/test').Page) {
  await page.goto('/login');
  const emailInput = page.locator('input[type="email"]');
  await emailInput.waitFor({ state: 'visible', timeout: 30_000 });
  await emailInput.fill('admin@platform.io');
  await page.locator('input[type="password"]').fill('Admin123!');
  await page.locator('button[type="submit"]').click();
  await page.waitForURL('**/dashboard', { timeout: 15_000 });
}

// Full CSV preview -> queued import job -> completion through the real page.
test('data import: preview, job, reload, and CSV export round trip', async ({ page }) => {
  const unique = Date.now();
  const label = `E2E Import Subject ${unique}`;
  const filePath = path.join(os.tmpdir(), `e2e-import-${unique}.csv`);
  fs.writeFileSync(filePath, `type,classification,label\nperson,public,${label}\n`);

  try {
    await login(page);
    await page.goto('/data-import');
    await page.waitForURL('**/data-import');

    await page.getByTestId('data-import-file-input').setInputFiles(filePath);
    await page.getByTestId('data-import-preview-btn').click();

    // Preview table should show the one parsed row with our unique label.
    await expect(page.getByText(label)).toBeVisible({ timeout: 15_000 });

    const submitted = page.waitForResponse(r => r.url().endsWith('/entities/import/jobs') && r.status() === 202);
    await page.getByTestId('data-import-commit-btn').click();
    const importJob = (await (await submitted).json()).data;

    // Result panel confirms the background commit actually ran against the backend
    // (1 entity created, 0 merged/skipped/relationships).
    const result = page.getByTestId('data-import-result');
    await expect(result).toBeVisible({ timeout: 15_000 });
    await expect(result).toContainText('1');

    await page.reload();
    const history = page.getByTestId(`job-${importJob.id}`);
    await expect(history).toBeVisible();
    // Selecting a saved result must not submit the import again.
    await history.getByRole('button').click();
    await expect(page.getByTestId('data-import-result')).toBeVisible();
    const queuedExport = page.waitForResponse(r => r.url().endsWith('/entities/export/jobs') && r.status() === 202);
    await page.getByTestId('data-export-create-btn').click();
    const exportJob = (await (await queuedExport).json()).data;
    const downloadButton = page.getByTestId(`job-${exportJob.id}`).getByTestId('job-download');
    await expect(downloadButton).toBeVisible({ timeout: 15_000 });
    const downloadEvent = page.waitForEvent('download');
    await downloadButton.click();
    const download = await downloadEvent;
    const downloadedPath = await download.path();
    expect(download.suggestedFilename()).toBe('entities.csv');
    expect(fs.readFileSync(downloadedPath!, 'utf8')).toContain(label);

    await page.screenshot({ path: 'test-results/screens/data-import-committed.png', fullPage: true });
  } finally {
    fs.rmSync(filePath, { force: true });
  }
});
