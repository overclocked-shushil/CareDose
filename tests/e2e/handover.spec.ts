import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('CareDose SLM Handover & Large Print Removal E2E', () => {
  test('header has no Large print button in any shell', async ({ page }) => {
    for (const path of [
      '/en',
      '/en/design-system',
      '/en/shells/auth',
      '/en/shells/family',
      '/en/shells/nurse',
      '/en/shells/nurse/handover',
      '/en/shells/org',
      '/en/shells/platform',
    ]) {
      await page.goto(path);
      await expect(page.getByTestId('large-print-toggle')).toHaveCount(0);
      await expect(page.getByRole('button', { name: /large print/i })).toHaveCount(0);
    }
  });

  test('nurse handover workflow: generate, expand originals, mark reviewed, acknowledge, i18n, and axe check', async ({
    page,
  }) => {
    await page.goto('/en/shells/auth');
    await expect(page.locator('body')).toBeVisible();

    await page.goto('/en/shells/nurse/handover');
    await page.getByTestId('generate-handover-btn').click();

    await expect(page.getByTestId('handover-status-badge')).toHaveText('draft');
    await expect(page.getByTestId('mark-reviewed-btn')).toBeDisabled();

    // Expand original notes for residents with AI summary (res-a and res-b)
    await page.getByTestId('toggle-original-res-a').click();
    await expect(page.getByTestId('original-note-res-a')).toBeVisible();
    await page.getByTestId('toggle-original-res-b').click();
    await expect(page.getByTestId('original-note-res-b')).toBeVisible();

    await expect(page.getByTestId('mark-reviewed-btn')).toBeEnabled();
    await page.getByTestId('mark-reviewed-btn').click();
    await page.getByTestId('confirm-handover-action').click();
    await expect(page.getByTestId('handover-status-badge')).toHaveText('reviewed');

    await page.getByTestId('acknowledge-btn').click();
    await page.getByTestId('confirm-handover-action').click();
    await expect(page.getByTestId('handover-status-badge')).toHaveText('acknowledged');

    // Run axe accessibility check on the handover page (no serious or critical violations)
    const axeResults = await new AxeBuilder({ page }).analyze();
    const seriousOrCritical = axeResults.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    );
    expect(seriousOrCritical).toEqual([]);

    // Switch language to hi and kn and confirm no missing keys
    await page.goto('/hi/shells/nurse/handover');
    await expect(page.locator('body')).toContainText('शिफ्ट हैंडओवर');
    await expect(page.locator('body')).not.toContainText('handover.');

    await page.goto('/kn/shells/nurse/handover');
    await expect(page.locator('body')).toContainText('ಶಿಫ್ಟ್ ಹ್ಯಾಂಡ್‌ಓವರ್');
    await expect(page.locator('body')).not.toContainText('handover.');
  });

  test('SLM-down scenario degrades gracefully to original notes with notice', async ({ page }) => {
    await page.goto('/en/shells/nurse/handover?slmDown=1');
    await page.getByTestId('generate-handover-btn').click();

    await expect(page.getByTestId('slm-unavailable-notice')).toBeVisible();
    await expect(page.getByTestId('handover-card-res-a')).toContainText(
      'Original note (summary unavailable)',
    );
    await expect(page.getByTestId('handover-card-res-a')).toContainText(
      'Resident A walked in the courtyard at 09:30',
    );
  });
});
