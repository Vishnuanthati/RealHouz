import { test, expect } from '@playwright/test';

test('home navbar RealHouz wordmark, fixed header positioning, inline Sign In gating, and Buy dropdown pages', async ({ page }) => {
  await page.goto('/');

  // 1. Brand wordmark "RealHouz" with #926C15 burnished gold only on "Houz"
  const houzSpan = page.locator('header .realhouz-houz').first();
  await expect(houzSpan).toHaveText('Houz');
  const houzColor = await houzSpan.evaluate((el) => getComputedStyle(el).color);
  expect(houzColor).toBe('rgb(146, 108, 21)');

  const realSpan = page.locator('header .realhouz-wordmark > span').first();
  await expect(realSpan).toHaveText('Real');
  const realColor = await realSpan.evaluate((el) => getComputedStyle(el).color);
  expect(realColor).not.toBe('rgb(146, 108, 21)');

  const headerPosition = await page.locator('header').first().evaluate((el) => getComputedStyle(el).position);
  expect(headerPosition).toBe('fixed');

  // 2. Clicking Sign In opens dialog on the home page itself without routing to /auth
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('dialog', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'User', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole('button', { name: 'Close modal' }).click();

  // 3. Before signing in, clicking Discover opens the Sign In dialog on home
  await page.getByRole('link', { name: 'Discover' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Sign in' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  // 4. Signing in as demo buyer proceeds to /discover
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => {
    (window as unknown as { __persistentLogoNode?: Element | null }).__persistentLogoNode =
      document.querySelector('header .realhouz-wordmark');
  });
  const homeLogoBox = await page.locator('header a[aria-label="RealHouz Home"]').first().boundingBox();
  const homeWordmarkBox = await page.locator('header .realhouz-slide-mask').first().boundingBox();
  const homeBuyBox = await page.getByRole('button', { name: 'Buy', exact: true }).boundingBox();
  const homeNavBox = await page.locator('header nav').boundingBox();
  await page.getByRole('button', { name: /Continue as demo buyer/ }).click();
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.locator('main > section').first()).toBeVisible();

  // Verify fixed navbar, persistent logo node (no remount/change), wordmark and nav position across tabs
  const sameLogoAfterDiscover = await page.evaluate(
    () =>
      document.querySelector('header .realhouz-wordmark') ===
      (window as unknown as { __persistentLogoNode?: Element | null }).__persistentLogoNode
  );
  expect(sameLogoAfterDiscover).toBe(true);
  const discoverSectionAnim = await page.evaluate(
    () => getComputedStyle(document.querySelector('main > section')!).animationName
  );
  expect(discoverSectionAnim).toBe('studio-enter');

  const discoverPosition = await page.locator('header').first().evaluate((el) => getComputedStyle(el).position);
  expect(discoverPosition).toBe('fixed');
  const discoverLogoBox = await page.locator('header a[aria-label="RealHouz Home"]').first().boundingBox();
  const discoverWordmarkBox = await page.locator('header .realhouz-slide-mask').first().boundingBox();
  const discoverBuyBox = await page.getByRole('button', { name: 'Buy', exact: true }).boundingBox();
  const discoverNavBox = await page.locator('header nav').boundingBox();
  expect(Math.abs((homeLogoBox?.x ?? 0) - (discoverLogoBox?.x ?? 0))).toBeLessThanOrEqual(2);
  expect(Math.abs((homeLogoBox?.y ?? 0) - (discoverLogoBox?.y ?? 0))).toBeLessThanOrEqual(2);
  expect(Math.abs((homeWordmarkBox?.x ?? 0) - (discoverWordmarkBox?.x ?? 0))).toBeLessThanOrEqual(2);
  expect(Math.abs((homeBuyBox?.x ?? 0) - (discoverBuyBox?.x ?? 0))).toBeLessThanOrEqual(2);
  expect(Math.abs((homeNavBox?.y ?? 0) - (discoverNavBox?.y ?? 0))).toBeLessThanOrEqual(2);
  expect(Math.abs((homeNavBox?.height ?? 0) - (discoverNavBox?.height ?? 0))).toBeLessThanOrEqual(2);

  // 5. Discover page has left inputs and animated video showcase + real images
  await expect(page.getByLabel('Property discovery filters')).toBeVisible();
  await expect(page.locator('.discover-page video')).toBeVisible();

  // 6. Clicking Buy opens the Buy mega-menu and navigates to Buy categories; Rent opens Rent mega-menu and navigates to Rent
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  const buyMenu = page.getByRole('menu', { name: 'Buy properties mega menu' });
  await expect(buyMenu).toBeVisible();
  await buyMenu.getByRole('menuitem', { name: 'Buy Plots / Land' }).click();
  await expect(page).toHaveURL(/\/buy\?category=plots$/);
  await expect(page.getByRole('heading', { name: /Explore Properties for Sale/i })).toBeVisible();

  await page.getByRole('button', { name: 'Rent', exact: true }).click();
  const rentMenu = page.getByRole('menu', { name: 'Rent properties mega menu' });
  await expect(rentMenu).toBeVisible();
  await rentMenu.getByRole('menuitem', { name: 'Rent Apartments / Flats' }).click();
  await expect(page).toHaveURL(/\/rent\?category=apartments$/);
  await expect(page.getByRole('heading', { name: /Discover Homes & Workspaces for Rent/i })).toBeVisible();

  // 7. Switching to Sell a Property, Building Studio, and back to Home preserves the exact same logo node with smooth tab rendering
  await page.getByRole('button', { name: 'Join RealHouz', exact: true }).click();
  await expect(page).toHaveURL(/\/sell$/);
  await page.getByRole('button', { name: 'Building Studio', exact: true }).click();
  await expect(page).toHaveURL(/\/studio$/);
  const sameLogoAfterStudio = await page.evaluate(
    () =>
      document.querySelector('header .realhouz-wordmark') ===
      (window as unknown as { __persistentLogoNode?: Element | null }).__persistentLogoNode
  );
  expect(sameLogoAfterStudio).toBe(true);

  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  const sameLogoBackHome = await page.evaluate(
    () =>
      document.querySelector('header .realhouz-wordmark') ===
      (window as unknown as { __persistentLogoNode?: Element | null }).__persistentLogoNode
  );
  expect(sameLogoBackHome).toBe(true);
  const homeMainAnim = await page.evaluate(
    () => getComputedStyle(document.querySelector('main.home-tab-enter')!).animationName
  );
  expect(homeMainAnim).toBe('tab-fade-enter');
});
