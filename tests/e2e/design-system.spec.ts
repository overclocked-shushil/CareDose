import { test, expect } from '@playwright/test';

test.describe('CareDose Design System & Shells', () => {
  test('renders design system preview in English and switches to Hindi and Kannada', async ({
    page,
  }) => {
    await page.goto('/en/design-system');
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();

    for (const status of [
      'Upcoming',
      'Due',
      'Overdue',
      'Administered',
      'Delayed',
      'Refused',
      'Not Given',
      'Missed',
    ]) {
      await expect(page.getByText(status, { exact: true }).first()).toBeVisible();
    }

    await page.goto('/hi/design-system');
    await expect(page.locator('body')).toContainText('हिन्दी');

    await page.goto('/kn/design-system');
    await expect(page.locator('body')).toContainText('ಕನ್ನಡ');
  });

  test('renders all 5 portal layout shells', async ({ page }) => {
    for (const path of [
      '/en/shells/auth',
      '/en/shells/family',
      '/en/shells/nurse',
      '/en/shells/org',
      '/en/shells/platform',
    ]) {
      await page.goto(path);
      await expect(page.locator('body')).toBeVisible();
    }
  });
});
