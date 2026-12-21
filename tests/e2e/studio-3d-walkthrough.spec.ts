import { expect, test } from '@playwright/test';
import path from 'node:path';

test.describe('Building Studio Realistic 3D View, Camera Presets, Rotate 90°, Filter Redesign & Walkthrough', () => {
  test('supports perspective camera presets, on-canvas Rotate 90°, filter-aware Redesign, and scroll Walkthrough', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 920 });
    await page.goto('/studio');

    const preview = page.locator('.studio-preview');
    await expect(preview).toBeVisible();
    const canvas = preview.locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 20000 });
    // Allow HDR textures and GLTF furniture/shrubs to finish decoding
    await page.waitForTimeout(2200);

    const shotDir = process.env.SCREENSHOT_DIR;
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, '01-studio-3d-realistic.png') });
    }

    // 1. Verify camera perspective presets (Perspective, Front, Rear, Left, Right, Top)
    const presetBar = page.getByRole('group', { name: '3D camera views' });
    for (const preset of ['front', 'rear', 'left', 'right', 'top', 'perspective']) {
      const btn = presetBar.getByRole('button', { name: preset, exact: true });
      await btn.click();
      await expect(btn).toHaveAttribute('aria-pressed', 'true');
      await page.waitForTimeout(350);
    }
    if (shotDir) {
      await presetBar.getByRole('button', { name: 'front', exact: true }).click();
      await page.waitForTimeout(550);
      await page.screenshot({ path: path.join(shotDir, '02-studio-front-view.png') });
      await presetBar.getByRole('button', { name: 'top', exact: true }).click();
      await page.waitForTimeout(550);
      await page.screenshot({ path: path.join(shotDir, '03-studio-top-view.png') });
      await presetBar.getByRole('button', { name: 'perspective', exact: true }).click();
      await page.waitForTimeout(550);
    }

    // 2. Verify Rotate 90° button lives directly inside the 3D view section and cycles 0° -> 90° -> 180° -> 270° -> 0°
    const rotateBtn = preview.getByRole('button', { name: /Rotate 90°/i });
    await expect(rotateBtn).toBeVisible();
    await expect(rotateBtn).toContainText('0°');

    await rotateBtn.click();
    await expect(rotateBtn).toContainText('90°');
    await page.waitForTimeout(350);
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, '04-studio-rotated-90.png') });
    }

    await rotateBtn.click();
    await expect(rotateBtn).toContainText('180°');
    await rotateBtn.click();
    await expect(rotateBtn).toContainText('270°');
    await rotateBtn.click();
    await expect(rotateBtn).toContainText('0°');

    // 3. Select Architectural Style filter and verify Redesign respects selected filters
    await page.getByRole('button', { name: /^6\. Architectural Style/ }).click();
    await page.getByRole('button', { name: /Traditional Indian.*Pillared veranda/i }).click();
    await page.waitForTimeout(450);

    const redesignBtn = preview.getByRole('button', { name: 'Redesign', exact: true });
    await expect(redesignBtn).toBeVisible();
    await redesignBtn.click();
    await expect(page.getByRole('status').filter({ hasText: /Traditional Indian/i })).toBeVisible();
    await expect(preview.locator('.preview-overlay')).toContainText('Traditional Indian');
    await page.waitForTimeout(600);
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, '05-studio-redesign-filter.png') });
    }

    // Switch back to Contemporary & redesign once more for realistic walkthrough shot
    await page.getByRole('button', { name: /Contemporary.*Textured travertine/i }).click();
    await redesignBtn.click();
    await page.waitForTimeout(600);

    // 4. Verify Walkthrough button & smooth scroll inside the 3D view
    const walkBtn = preview.getByRole('button', { name: 'Walkthrough', exact: true });
    await expect(walkBtn).toBeVisible();
    await walkBtn.click();

    await expect(preview.getByRole('button', { name: 'Exit Walkthrough', exact: true })).toBeVisible();
    await expect(preview.getByText('Entrance Approach')).toBeVisible();
    await page.waitForTimeout(600);
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, '06-walkthrough-entrance.png') });
    }

    // Scroll inside the 3D canvas to walk smoothly into Foyer & Living Lounge -> Dining & Kitchen -> Master Suite
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    for (let step = 0; step < 6; step++) {
      await page.mouse.wheel(0, 180);
      await page.waitForTimeout(140);
    }
    await page.waitForTimeout(550);
    await expect(preview.getByText('Foyer & Living Lounge')).toBeVisible();
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, '07-walkthrough-living.png') });
    }

    // Continue scrolling deeper into Dining & Modular Kitchen and Master Bedroom Suite
    for (let step = 0; step < 8; step++) {
      await page.mouse.wheel(0, 200);
      await page.waitForTimeout(140);
    }
    await page.waitForTimeout(650);
    await expect(
      preview.getByText(/Dining & Modular Kitchen|Master Bedroom Suite/),
    ).toBeVisible();
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, '08-walkthrough-interior-deep.png') });
    }

    // Exit walkthrough cleanly
    await preview.getByRole('button', { name: 'Exit Walkthrough', exact: true }).click();
    await expect(preview.getByRole('button', { name: 'Walkthrough', exact: true })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
