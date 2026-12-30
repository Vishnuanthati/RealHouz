import { expect, test } from '@playwright/test';

const ONE_BY_ONE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test('AI Interior Redesign section works inside Building Studio -> Interiors without altering existing controls', async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      'buildvista-demo-identity',
      JSON.stringify({
        id: 'e2e-buyer-1',
        name: 'E2E Buyer',
        email: 'e2e@realhouz.in',
        role: 'buyer',
        demo: true,
      })
    );
  });

  await page.route('**/api/interior-ai/detect-room', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        detected: true,
        provider: 'test-vision',
        analysis: {
          detectedRoomType: 'Living Room',
          confidence: 94,
          observedElements: ['large window', 'sofa wall'],
          lightingCondition: 'Daylight',
          perspectiveNotes: 'Eye-level wide view',
        },
      }),
    });
  });

  await page.route('**/api/interior-ai/generate', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ configured: true, provider: 'openai' }),
      });
      return;
    }
    const imgUrl = `data:image/png;base64,${ONE_BY_ONE_PNG_BASE64}`;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        promptUsed: 'Modern Living Room redesign',
        provider: 'OpenAI Images API',
        variations: [
          {
            id: 'v-1',
            index: 1,
            imageDataUrl: imgUrl,
            promptUsed: 'Modern Living Room redesign',
            provider: 'OpenAI Images API',
            model: 'gpt-image-1',
            createdAt: new Date().toISOString(),
          },
          {
            id: 'v-2',
            index: 2,
            imageDataUrl: imgUrl,
            promptUsed: 'Modern Living Room redesign',
            provider: 'OpenAI Images API',
            model: 'gpt-image-1',
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    });
  });

  await page.goto('/studio');

  // 1. Click Interior Design dropdown -> displays two options directly below
  await page.getByRole('tab', { name: 'Interior Design', exact: true }).click();
  const menu = page.getByRole('menu', { name: 'Interior Design options' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Interior Design Studio' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'AI Interior Redesign' })).toBeVisible();

  // 2. Click Interior Design Studio -> navigates directly to existing Interior Design Studio
  await menu.getByRole('menuitem', { name: 'Interior Design Studio' }).click();
  const panel = page.locator('section.interior');
  await expect(panel.getByLabel('Material palette')).toBeVisible();
  await expect(panel.getByRole('button', { name: /Save Interior Design/i })).toBeVisible();

  // Return to Building Studio via Your design
  await panel.getByRole('button', { name: 'Your design', exact: true }).click();

  // 3. Click Interior Design dropdown -> AI Interior Redesign -> navigates directly to AI Interior Redesign
  await page.getByRole('tab', { name: 'Interior Design', exact: true }).click();
  await page.getByRole('menuitem', { name: 'AI Interior Redesign' }).click();
  const aiSection = page.locator('#ai-interior-redesign-section');
  await expect(aiSection).toBeVisible();
  await expect(aiSection.getByRole('heading', { name: 'AI Interior Redesign' })).toBeVisible();

  // Describe Your Dream Interior textarea is ALWAYS visible even before uploading an image
  const dreamBox = aiSection.getByLabel('Describe Your Dream Interior');
  await expect(dreamBox).toBeVisible();
  await expect(dreamBox).toHaveAttribute(
    'placeholder',
    'Describe how you want to redesign your room, including furniture, colours, lighting, flooring, materials and decorations...'
  );

  // Upload a room image
  await aiSection.getByLabel('Upload room image').setInputFiles({
    name: 'living-room.png',
    mimeType: 'image/png',
    buffer: Buffer.from(ONE_BY_ONE_PNG_BASE64, 'base64'),
  });

  await expect(aiSection.getByAltText('Uploaded room preview')).toBeVisible();
  await expect(aiSection.getByText(/AI Detected: Living Room/i)).toBeVisible();

  await dreamBox.fill('Modern warm oak living room with linen sofa and brass pendant lighting');

  // Select a tool and style
  await aiSection.getByRole('button', { name: /Empty Room Furnishing/i }).click();
  await aiSection.getByRole('button', { name: /Japandi/i }).click();

  // Generate AI Interior Design from Describe Your Dream Interior
  await aiSection.getByRole('button', { name: 'Generate AI Interior Design' }).first().click();

  await expect(aiSection.getByAltText('Generated dream interior side-by-side')).toBeVisible();
  await expect(aiSection.getByRole('button', { name: 'Download', exact: true })).toBeVisible();
  await expect(aiSection.getByRole('button', { name: 'Regenerate', exact: true })).toBeVisible();
  await expect(aiSection.getByLabel('Before and after comparison slider')).toBeVisible();
  await expect(aiSection.getByRole('button', { name: 'Side-by-Side' })).toBeVisible();
  await expect(aiSection.getByRole('button', { name: 'Variation 2' })).toBeVisible();
});
