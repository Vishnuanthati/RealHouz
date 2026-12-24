import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let activeMockCookie = '';

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      if (!activeMockCookie) return undefined;
      const [k, ...rest] = activeMockCookie.split('=');
      return k === name ? { name, value: rest.join('=') } : undefined;
    },
  }),
}));

import { getDataRoot } from '../src/lib/data-dir';
const DATA_DIR = getDataRoot();
const PRO_FILE = path.join(DATA_DIR, 'professionals.json');
const QUOTES_FILE = path.join(DATA_DIR, 'professional-quotations.json');
const NOTIFS_FILE = path.join(DATA_DIR, 'professional-notifications.json');
const PRO_DOCS = path.join(DATA_DIR, 'documents', 'professionals');

let proBackup: string | null = null;
let quotesBackup: string | null = null;
let notifsBackup: string | null = null;

function createDummyFile(name: string, type = 'application/pdf') {
  return new File([Buffer.from('%PDF-1.4 dummy content')], name, { type });
}

describe('RealHouz BuildConnect Professional Registration, Approval, Auth & Quotations', () => {
  let adminCookie = '';
  let proCookie = '';

  beforeAll(() => {
    proBackup = fs.existsSync(PRO_FILE) ? fs.readFileSync(PRO_FILE, 'utf8') : null;
    quotesBackup = fs.existsSync(QUOTES_FILE) ? fs.readFileSync(QUOTES_FILE, 'utf8') : null;
    notifsBackup = fs.existsSync(NOTIFS_FILE) ? fs.readFileSync(NOTIFS_FILE, 'utf8') : null;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(PRO_FILE, '[]', 'utf8');
    fs.writeFileSync(QUOTES_FILE, '[]', 'utf8');
    fs.writeFileSync(NOTIFS_FILE, '[]', 'utf8');
  });

  afterAll(() => {
    if (proBackup !== null) fs.writeFileSync(PRO_FILE, proBackup, 'utf8');
    else if (fs.existsSync(PRO_FILE)) fs.unlinkSync(PRO_FILE);

    if (quotesBackup !== null) fs.writeFileSync(QUOTES_FILE, quotesBackup, 'utf8');
    else if (fs.existsSync(QUOTES_FILE)) fs.unlinkSync(QUOTES_FILE);

    if (notifsBackup !== null) fs.writeFileSync(NOTIFS_FILE, notifsBackup, 'utf8');
    else if (fs.existsSync(NOTIFS_FILE)) fs.unlinkSync(NOTIFS_FILE);

    if (fs.existsSync(PRO_DOCS)) {
      fs.rmSync(PRO_DOCS, { recursive: true, force: true });
    }
    vi.restoreAllMocks();
  });

  it('blocks registration for Labourers & Skilled Workers', async () => {
    const { POST } = await import('@/app/api/professionals/register/route');
    const fd = new FormData();
    fd.append(
      'payload',
      JSON.stringify({
        category: 'labourers',
        primarySubcategory: 'Masons',
        subcategories: ['Masons'],
        registrationType: 'Individual',
        fullName: 'Test Mason',
        phone: '9876543210',
        email: 'mason@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
        designation: 'Mason',
        yearsOfExperience: 5,
        servicesProvided: ['Brickwork'],
        description: 'Experienced mason in Hyderabad for residential work.',
        languagesKnown: ['Telugu'],
        availabilityStatus: 'Available',
        state: 'Telangana',
        district: 'Hyderabad',
        city: 'Hyderabad',
        locality: 'Madhapur',
        address: 'Plot 12, Madhapur, Hyderabad',
        pinCode: '500081',
        serviceLocations: ['Hyderabad'],
        maxCoverageDistanceKm: 30,
        acceptedTerms: true,
      })
    );
    const res = await POST(new Request('http://localhost/api/professionals/register', { method: 'POST', body: fd }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/Labourers & Skilled Workers/i);
  });

  it('executes full workflow: Register -> Pending blocks login -> Admin Approves -> Public BuildConnect -> Others Sign In -> Quote -> Suspend', async () => {
    const { POST: registerPost } = await import('@/app/api/professionals/register/route');
    const { POST: signInPost } = await import('@/app/api/auth/signin/route');
    const { GET: publicProsGet } = await import('@/app/api/public/professionals/route');
    const { POST: adminReviewPost, GET: adminProsGet } = await import('@/app/api/admin/professionals/route');
    const { POST: quotePost, PATCH: quotePatch } = await import('@/app/api/professionals/quotations/route');

    // 1. Register a Builder
    const fd = new FormData();
    fd.append(
      'payload',
      JSON.stringify({
        category: 'builders',
        primarySubcategory: 'Residential Builders',
        subcategories: ['Residential Builders', 'Villa Contractors'],
        registrationType: 'Company',
        fullName: 'Srinivas Rao',
        username: 'srinivas_rao',
        phone: '9876543210',
        email: 'srinivas.builder@example.com',
        password: 'Builder@1234',
        confirmPassword: 'Builder@1234',
        companyName: 'Rao Infra Projects',
        designation: 'Managing Director',
        yearsOfExperience: 12,
        servicesProvided: ['Turnkey Villas', 'Residential Construction'],
        description: 'Premium residential villa construction across Kokapet and Jubilee Hills.',
        languagesKnown: ['English', 'Telugu'],
        availabilityStatus: 'Available',
        state: 'Telangana',
        district: 'Rangareddy',
        city: 'Hyderabad',
        locality: 'Kokapet',
        address: 'Plot 45, Kokapet, Hyderabad',
        pinCode: '500075',
        serviceLocations: ['Kokapet', 'Hyderabad'],
        maxCoverageDistanceKm: 60,
        categoryDetails: { chargesPerSqFt: '₹2,100 / sq.ft', completedProjects: '18' },
        acceptedTerms: true,
      })
    );
    fd.append('doc_identityProof', createDummyFile('aadhaar.pdf'));
    fd.append('doc_panCard', createDummyFile('pan.pdf'));
    fd.append('doc_addressProof', createDummyFile('address.pdf'));
    fd.append('doc_profilePhoto', createDummyFile('photo.png', 'image/png'));
    fd.append('doc_companyRegistration', createDummyFile('company.pdf'));
    fd.append('doc_gstCertificate', createDummyFile('gst.pdf'));

    const regRes = await registerPost(
      new Request('http://localhost/api/professionals/register', { method: 'POST', body: fd })
    );
    expect(regRes.status).toBe(201);
    const regJson = await regRes.json();
    expect(regJson.registrationId).toMatch(/^PRO-RHZ-/);

    // 2. Pending professional cannot sign in via Others
    const pendingSignIn = await signInPost(
      new Request('http://localhost/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'seller',
          email: 'srinivas.builder@example.com',
          password: 'Builder@1234',
        }),
      })
    );
    expect(pendingSignIn.status).toBe(403);

    // 3. Not published on BuildConnect yet
    const { NextRequest } = await import('next/server');
    const pubBefore = await publicProsGet(
      new NextRequest('http://localhost/api/public/professionals?category=builders')
    );
    const pubBeforeJson = await pubBefore.json();
    expect(pubBeforeJson.professionals).toHaveLength(0);

    // 4. Sign in as Admin (via /api/auth/signin role=admin)
    const adminLoginRes = await signInPost(
      new Request('http://localhost/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'admin',
          email: process.env.REALHOUZ_ADMIN_EMAIL || 'admin@realhouz.in',
          password: process.env.REALHOUZ_ADMIN_PASSWORD || 'BuildVista@Admin2026',
        }),
      })
    );
    expect(adminLoginRes.status).toBe(200);
    adminCookie = adminLoginRes.headers.get('set-cookie')?.split(';')[0] || '';
    activeMockCookie = adminCookie;

    const listRes = await adminProsGet();
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.stats.total).toBe(1);
    const proId = listJson.professionals[0].id;

    // 5. Admin Approves
    const approveRes = await adminReviewPost(
      new Request('http://localhost/api/admin/professionals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: proId, action: 'Approve' }),
      })
    );
    expect(approveRes.status).toBe(200);
    const approveJson = await approveRes.json();
    expect(approveJson.professional.status).toBe('Approved');
    expect(approveJson.professional.accountStatus).toBe('Active');

    // 6. Now published on BuildConnect
    const pubAfter = await publicProsGet(
      new NextRequest('http://localhost/api/public/professionals?category=builders&subcategory=Residential%20Builders')
    );
    const pubAfterJson = await pubAfter.json();
    expect(pubAfterJson.professionals).toHaveLength(1);
    expect(pubAfterJson.professionals[0].displayName).toBe('Rao Infra Projects');

    // 7. Approved Professional signs in via Others
    const proSignIn = await signInPost(
      new Request('http://localhost/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'seller',
          email: 'srinivas.builder@example.com',
          password: 'Builder@1234',
        }),
      })
    );
    expect(proSignIn.status).toBe(200);
    const proSignInJson = await proSignIn.json();
    expect(proSignInJson.user.role).toBe('professional');
    expect(proSignInJson.redirectTo).toBe('/professional-dashboard');
    proCookie = proSignIn.headers.get('set-cookie')?.split(';')[0] || '';

    // 8. Customer submits Request Quote -> Professional responds
    activeMockCookie = proCookie;

    const quoteRes = await quotePost(
      new Request('http://localhost/api/professionals/quotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          professionalId: proId,
          customerName: 'Ananya Sharma',
          customerEmail: 'ananya@example.com',
          customerPhone: '9123456789',
          location: 'Kokapet',
          budget: '₹80 Lakhs',
          preferredTimeline: '6 months',
          projectRequirements: 'Need turnkey G+2 villa construction on 300 sq yds plot.',
        }),
      })
    );
    expect(quoteRes.status).toBe(201);
    const quoteJson = await quoteRes.json();

    const quoteUpdateRes = await quotePatch(
      new Request('http://localhost/api/professionals/quotations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: quoteJson.quotation.id,
          status: 'Quotation Submitted',
          quotedAmount: '₹78,50,000',
          quotationDetails: 'Includes structure, electrical, plumbing, and standard finishes.',
        }),
      })
    );
    expect(quoteUpdateRes.status).toBe(200);
    const quoteUpdateJson = await quoteUpdateRes.json();
    expect(quoteUpdateJson.quotation.status).toBe('Quotation Submitted');

    // 9. Admin Suspends -> removed from BuildConnect and sign-in blocked
    activeMockCookie = adminCookie;

    const suspendRes = await adminReviewPost(
      new Request('http://localhost/api/admin/professionals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: proId, action: 'Suspend', reason: 'Audit hold' }),
      })
    );
    expect(suspendRes.status).toBe(200);

    const pubSuspended = await publicProsGet(
      new NextRequest('http://localhost/api/public/professionals?category=builders')
    );
    expect((await pubSuspended.json()).professionals).toHaveLength(0);

    const suspendedSignIn = await signInPost(
      new Request('http://localhost/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'seller',
          email: 'srinivas.builder@example.com',
          password: 'Builder@1234',
        }),
      })
    );
    expect(suspendedSignIn.status).toBe(403);
  });
});
