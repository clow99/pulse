import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the sample portfolio opens uptime without contacting a workspace', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (/^\/api\/(projects|sites|reports|collect)\b/.test(path)) requests.push(path);
  });
  await page.goto('/');
  const tour = page.getByRole('region', { name: 'Interactive product preview' });
  const overview = tour.getByRole('tab', { name: 'Overview' });
  const portfolio = tour.getByRole('tab', { name: 'Portfolio' });
  await overview.focus();
  await overview.press('End');
  await expect(portfolio).toBeFocused();
  await expect(portfolio).toHaveAttribute('aria-selected', 'true');
  const panel = tour.getByRole('tabpanel', { name: 'Portfolio' });
  await expect(panel.getByRole('listitem')).toHaveCount(3);
  await expect(tour.getByText('Sample data')).toBeVisible();
  expect(await tour.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  const results = await new AxeBuilder({ page }).include('#product')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
  await panel.getByRole('button', { name: /Review the July 8 interruption/ }).click();
  await expect(tour.getByRole('tab', { name: 'Uptime' })).toBeFocused();
  await expect(tour.getByRole('tabpanel', { name: 'Uptime' }).getByText(/Interrupted service/)).toBeVisible();
  await page.keyboard.press('Home');
  await expect(overview).toBeFocused();
  expect(requests).toEqual([]);
});
