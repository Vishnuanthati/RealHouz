import { test, expect } from '@playwright/test';
import { startTestSmtpServer } from '../helpers/smtp-test-server';

test('partner application, private review, corrections, approval, email and customer requests', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  test.skip(
    process.env.REALHOUZ_PARTNER_E2E !== '1',
    'Requires an isolated migrated PostgreSQL database and a local SMTP capture server.',
  );
  expect(new URL(process.env.DATABASE_URL!).hostname).toBe('127.0.0.1');
  expect(process.env.SMTP_HOST).toBe('127.0.0.1');
  test.setTimeout(150_000);
  const smtp = await startTestSmtpServer(Number(process.env.SMTP_PORT));
  const admin = await browser.newContext({ baseURL });
  const staff = await admin.newPage();
  const stamp = Date.now(),
    email = 'partner-' + stamp + '@example.test',
    password = 'Partner-E2e-7A';
  const name = 'Partner Test ' + stamp;
  try {
    await page.goto('/');
    await page
      .getByRole('button', { name: 'Partner with RealHouz (Broker/Agent)', exact: true })
      .first()
      .click();
    const form = page.getByRole('dialog', { name: 'Become a RealHouz Partner' });
    await expect(form).toBeVisible();
    await form.getByLabel('Full name').fill(name);
    await form.getByLabel('Email address').fill(email);
    await form.getByLabel('Mobile number').fill('9876543210');
    await form.getByLabel('Password', { exact: true }).fill(password);
    await form.getByLabel('Confirm password').fill(password);
    await form.getByLabel('Years of experience').fill('7');
    await form.getByLabel('City', { exact: true }).fill('Hyderabad');
    await form.getByLabel('Operating locations').fill('Kokapet, Narsingi');
    await form.getByLabel('Languages known').fill('Telugu, English');
    await form.getByLabel('Villas', { exact: true }).check();
    await form.getByLabel('RERA registration number').fill('TEST-' + stamp);
    const certificate = {
      name: 'test.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%%EOF'),
    };
    await form.getByLabel('RERA certificate (required)').setInputFiles(certificate);
    await form.getByLabel('I declare').check();
    await form.getByLabel('I accept').check();
    const submitted = page.waitForResponse(
      (r) => r.url().endsWith('/api/agents/applications') && r.request().method() === 'POST',
    );
    await form.getByRole('button', { name: 'Submit Application' }).click();
    const first = await submitted;
    expect(first.status()).toBe(201);
    const { id } = await first.json();
    await expect(form).toContainText('submitted successfully');
    await form.getByRole('button', { name: 'Close dialog' }).click();
    const login = () =>
      request.post('/api/auth/signin', { data: { role: 'agent', email, password } });
    expect((await login()).status()).toBe(403);
    expect((await request.get('/api/agents/' + id)).status()).toBe(404);
    const fileUrl = '/api/admin/agents/' + id + '/files/certificate';
    expect((await request.get(fileUrl)).status()).toBe(403);
    const staffLogin = await admin.request.post('/api/admin/auth/signin', {
      data: {
        identifier: process.env.REALHOUZ_ADMIN_EMAIL,
        password: process.env.REALHOUZ_ADMIN_PASSWORD,
      },
    });
    expect(staffLogin.ok()).toBe(true);
    await staff.goto('/admin?section=agents');
    const row = staff.getByRole('row').filter({ hasText: email });
    await row.getByRole('button', { name: 'View Details' }).click();
    await staff.getByRole('button', { name: 'Preview certificate' }).click();
    expect(
      (await admin.request.get(fileUrl + '?download=1')).headers()['content-disposition'],
    ).toContain('attachment');
    await staff.getByLabel('Rejection reason').fill('Correct your operating locations.');
    await staff.getByRole('button', { name: 'Reject', exact: true }).click();
    await expect(staff.getByRole('dialog')).toContainText('Email delivery: sent');
    expect(smtp.messages.at(-1)?.text).toContain('Correct your operating locations.');
    expect((await login()).status()).toBe(403);
    const multipart = {
      name,
      email,
      password,
      confirmPassword: password,
      mobile: '9876543210',
      agent_type: 'Individual Broker',
      agency: '',
      experience: '7',
      city: 'Hyderabad',
      languages: 'Telugu, English',
      locations: 'Kokapet',
      specializations: 'Villas',
      biography: 'Residential property consultant.',
      rera_id: 'TEST-' + stamp,
      authority: 'Telangana',
      expiry: '',
      terms: 'on',
      declaration: 'on',
      certificate,
    };
    expect(
      (
        await request.post('/api/agents/applications', {
          multipart: { ...multipart, password: 'Other-123Aa', confirmPassword: 'Other-123Aa' },
        })
      ).status(),
    ).toBe(409);
    expect((await request.post('/api/agents/applications', { multipart })).status()).toBe(201);
    expect((await request.post('/api/agents/applications', { multipart })).status()).toBe(409);
    await staff.reload();
    await row.getByRole('button', { name: 'View Details' }).click();
    await staff.getByLabel('Internal verification notes').fill('Reviewed the test certificate.');
    smtp.setFailNextSend(true);
    staff.once('dialog', (d) => d.accept());
    await staff.getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(staff.getByRole('dialog')).toContainText('Email delivery: failed');
    await staff.getByRole('button', { name: 'Retry email' }).click();
    await expect(staff.getByRole('dialog')).toContainText('Email delivery: sent');
    expect(smtp.messages.at(-1)?.subject).toBe(
      'Your RealHouz Partner Application Has Been Approved!',
    );
    expect(smtp.messages.at(-1)?.html).toContain('Sign In to RealHouz');
    const publicRow = await (await request.get('/api/agents/' + id)).json();
    expect(publicRow.name).toBe(name);
    for (const key of ['password', 'password_hash', 'certificate_name', 'email', 'mobile', 'notes'])
      expect(publicRow).not.toHaveProperty(key);
    await page.goto('/agents');
    const gate = page.getByRole('dialog', { name: 'Sign in', exact: true });
    await expect(gate).toBeVisible();
    await gate.getByRole('button', { name: /Continue as demo buyer/ }).click();
    await expect(page).toHaveURL(/\/agents$/);
    await expect(page.locator('nav a[href="/agents"]')).toHaveAttribute('aria-current', 'page');
    await page.getByLabel('Search by agent name').fill(name);
    await expect(page.getByText('1 available agent')).toBeVisible();
    await page.getByRole('button', { name: 'Contact Agent', exact: true }).click();
    async function contact() {
      const dlg = page.getByRole('dialog');
      await dlg.getByLabel('Customer name').fill('Customer Test');
      await dlg.getByLabel('Email', { exact: true }).fill('buyer@example.test');
      await dlg.getByLabel('Mobile number').fill('9876543210');
      return dlg;
    }
    const enquiry = await contact();
    await enquiry.getByLabel('Property requirements').fill('Villa in Kokapet');
    await enquiry.getByLabel('Message', { exact: true }).fill('Please arrange a viewing.');
    await enquiry.getByRole('button', { name: 'Send enquiry' }).click();
    await expect(enquiry).toContainText('delivered to the agent');
    await enquiry.getByRole('button', { name: 'Close dialog' }).click();
    await page.getByRole('button', { name: 'Book an Appointment' }).click();
    const appointment = await contact();
    await appointment
      .getByLabel('Preferred date')
      .fill(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
    await appointment.getByLabel('Preferred time').fill('11:30');
    await appointment.getByLabel('Appointment purpose').fill('Site visit');
    await appointment.getByRole('button', { name: 'Request appointment' }).click();
    await expect(appointment).toContainText('Appointment requested');
    await page.goto('/?signin=1&role=agent');
    const signin = page.getByRole('dialog', { name: 'Sign in', exact: true });
    await expect(signin.getByLabel('Account type')).toHaveValue('agent');
    await signin.getByLabel('Email address').fill(email);
    await signin.getByLabel('Password', { exact: true }).fill(password);
    await signin.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page).toHaveURL(/agent-dashboard/);
    await expect(page.getByText('Site visit')).toBeVisible();
    await expect(page.getByText('Villa in Kokapet')).toBeVisible();
    await staff.getByRole('button', { name: 'Suspend', exact: true }).click();
    await expect(staff.getByRole('dialog')).toContainText('SUSPENDED');
    expect((await page.request.get('/api/agents/inbox')).status()).toBe(403);
    expect((await request.get('/api/agents/' + id)).status()).toBe(404);
  } finally {
    await admin.close();
    await smtp.close();
  }
});

test('featured cards rotate independently of the architectural tour and fit the mobile hero', async ({
  page,
}) => {
  const offers = ['Courtyard villa', 'Garden plot'].map((name, i) => ({
    id: 'offer-' + i,
    name,
    location: 'Kokapet',
    kind: i ? 'plot' : 'villa',
    image: '/images/properties/courtyard-villa.jpg',
    price: 9000000,
    before: 10000000,
    percent: 10,
    badge: 'Discount',
  }));
  await page.route('**/api/public/promotions', (r) => r.fulfill({ json: offers }));
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/');
  const ad = page.getByRole('complementary', { name: 'Featured property offers' });
  await expect(ad.getByText('Courtyard villa')).toBeVisible();
  await expect(ad.getByText('Garden plot')).toBeVisible({ timeout: 7000 });
  await ad.hover();
  await page.waitForTimeout(4700);
  await expect(ad.getByText('Garden plot')).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(ad.getByText('Courtyard villa')).toBeVisible({ timeout: 7000 });
  await page.evaluate(() =>
    window.scrollTo({ top: window.innerHeight * 1.9, behavior: 'instant' }),
  );
  await expect(page.locator('#hero h2')).not.toHaveText('RealHouz');
  await expect(page.locator('#hero')).not.toContainText('% TOUR');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  const title = page.locator('#hero .hero-houz-slide');
  await expect(title).toBeVisible();
  await title.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
  for (const width of [1600, 1440, 1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 840 });
    const fits = await page.evaluate(() => {
      const card = document.querySelector('.rh-promo')!.getBoundingClientRect();
      const title = document.querySelector('.hero-houz-slide')!;
      const range = document.createRange();
      range.selectNodeContents(title);
      const text = range.getBoundingClientRect();
      return (
        document.documentElement.scrollWidth <= innerWidth &&
        Array.from(document.querySelectorAll('header > div:first-child button')).filter(b=>b.getBoundingClientRect().width).every(b=>b.getBoundingClientRect().right<=innerWidth) &&
        !(
          card.left < text.right &&
          card.right > text.left &&
          card.top < text.bottom &&
          card.bottom > text.top
        )
      );
    });
    expect(fits, 'layout at ' + width + 'px').toBe(true);
  }
  await ad.getByRole('link').click();
  await expect(page).toHaveURL(/\/buy\/offer-/);
});
