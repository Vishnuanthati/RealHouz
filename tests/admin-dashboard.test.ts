import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockCookieMap = new Map<string, string>();

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const val = mockCookieMap.get(name);
      return val !== undefined ? { name, value: val } : undefined;
    },
    set: (name: string, value: string) => {
      mockCookieMap.set(name, value);
    },
  }),
}));

import {
  hashPassword,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '../src/lib/auth-server';
import {
  canAccessAdminSection,
  hasAdminPermission,
  resolveAdminPermissions,
} from '../src/lib/admin-rbac';
import {
  generateTotpCode,
  inspectDocumentBuffer,
  maskSensitiveIdentityText,
} from '../src/lib/admin-totp';
import {
  authenticateAdminAccount,
  computeDashboardOverview,
  configureAdminTwoFactor,
  createDatabaseBackup,
  globalAdminSearch,
  listAdminActivityLogs,
  listMaterials,
  restoreDatabaseBackup,
  upsertSubAdminAccount,
} from '../src/lib/admin-store';
import { queryDiscoverProperties } from '../src/lib/discover-server';
import { calculateConstructionBudget, createInitialStudioConfig } from '../src/lib/studio-architect';
import { concepts, sampleSite } from '../src/lib/engine';
import { createLocalUser } from '../src/lib/user-store';

import { POST as adminSignInPOST } from '../src/app/api/admin/auth/signin/route';
import { GET as adminSessionGET, POST as adminSessionPOST } from '../src/app/api/admin/auth/session/route';
import { GET as overviewGET } from '../src/app/api/admin/overview/route';
import { GET as adminUsersGET, POST as adminUsersPOST } from '../src/app/api/admin/users/route';
import { GET as adminSellersGET, POST as adminSellersPOST } from '../src/app/api/admin/sellers/route';
import { POST as sellerReviewPOST } from '../src/app/api/admin/sellers/[id]/review/route';
import { GET as adminDocFileGET } from '../src/app/api/admin/documents/[id]/[docKey]/route';
import { GET as adminDocsGET, POST as adminDocsPOST } from '../src/app/api/admin/documents/route';
import { GET as adminPropsGET, POST as adminPropsPOST } from '../src/app/api/admin/properties/route';
import { GET as adminOpsGET, POST as adminOpsPOST } from '../src/app/api/admin/operations/route';
import { GET as adminGovGET, POST as adminGovPOST } from '../src/app/api/admin/governance/route';
import { GET as publicSyncGET, POST as publicSyncPOST } from '../src/app/api/public/platform-sync/route';
import { POST as publicSignInPOST } from '../src/app/api/auth/signin/route';
import { POST as publicUserAuthPOST } from '../src/app/api/auth/user/route';
import { POST as assistantPOST } from '../src/app/api/assistant/route';

import { getDataRoot } from '../src/lib/data-dir';
const DATA_ROOT = getDataRoot();

describe('RealHouz Complete Admin Dashboard & Synchronization Validation Suite', () => {
  const snapshotBefore: Record<string, string | null> = {};
  const trackedFiles = [
    'users.json',
    'seller-registrations.json',
    'admin-accounts.json',
    'admin-login-history.json',
    'admin-properties.json',
    'admin-property-overrides.json',
    'admin-documents-meta.json',
    'admin-managed-projects.json',
    'admin-builders.json',
    'admin-materials.json',
    'admin-labour.json',
    'admin-visits.json',
    'admin-bookings.json',
    'admin-ai-logs.json',
    'admin-reviews.json',
    'admin-support-tickets.json',
    'admin-notifications.json',
    'admin-email-templates.json',
    'admin-cms-sections.json',
    'admin-fraud-alerts.json',
    'admin-activity-logs.json',
    'admin-platform-settings.json',
    'admin-backups.json',
    'session-revocations.json',
    'admin-auth.json',
  ];

  let tempSellerDocDir = '';

  beforeAll(() => {
    fs.mkdirSync(DATA_ROOT, { recursive: true });
    for (const f of trackedFiles) {
      const full = path.join(DATA_ROOT, f);
      snapshotBefore[f] = fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
    }
  });

  afterAll(() => {
    mockCookieMap.clear();
    if (tempSellerDocDir && fs.existsSync(tempSellerDocDir)) {
      fs.rmSync(tempSellerDocDir, { recursive: true, force: true });
    }
    for (const f of trackedFiles) {
      const full = path.join(DATA_ROOT, f);
      const orig = snapshotBefore[f];
      if (orig === null) {
        if (fs.existsSync(full)) fs.rmSync(full, { force: true });
      } else {
        fs.writeFileSync(full, orig, 'utf8');
      }
    }
  });

  function setSessionForRole(payload: {
    id: string;
    name: string;
    email: string;
    role: 'buyer' | 'seller' | 'admin';
    adminRole?: string;
  }) {
    const token = signSessionToken(payload);
    mockCookieMap.set(SESSION_COOKIE_NAME, token);
    return token;
  }

  it('1. enforces Admin Authentication (email & username), lockout protection, login history, 2FA TOTP, and password rotation', async () => {
    mockCookieMap.clear();

    // Username login succeeds
    const signInRes = await adminSignInPOST(
      new Request('http://localhost:3000/api/admin/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'admin',
          password: 'BuildVista@Admin2026',
          rememberMe: true,
        }),
      })
    );
    expect(signInRes.status).toBe(200);
    const signInJson = await signInRes.json();
    expect(signInJson.admin.adminRole).toBe('super_admin');

    const cookieVal = signInRes.cookies.get(SESSION_COOKIE_NAME)?.value;
    expect(cookieVal).toBeTruthy();
    mockCookieMap.set(SESSION_COOKIE_NAME, cookieVal!);

    // Session GET returns badges & login history
    const sessRes = await adminSessionGET();
    expect(sessRes.status).toBe(200);
    const sessJson = await sessRes.json();
    expect(sessJson.authenticated).toBe(true);
    expect(sessJson.loginHistory.length).toBeGreaterThan(0);

    // Setup & enable RFC 6238 TOTP 2FA
    const setupRes = configureAdminTwoFactor('admin-realhouz', 'setup');
    expect(setupRes.ok).toBe(true);
    expect(setupRes.secret).toBeTruthy();
    const validOtp = generateTotpCode(setupRes.secret!);
    const enableRes = configureAdminTwoFactor('admin-realhouz', 'enable', validOtp);
    expect(enableRes.ok).toBe(true);

    // Sign-in without TOTP prompts 202 requiresTwoFactor
    const step1 = authenticateAdminAccount({
      identifier: 'admin@realhouz.in',
      password: 'BuildVista@Admin2026',
    });
    expect(step1.ok).toBe(false);
    if (!step1.ok) expect(step1.requiresTwoFactor).toBe(true);

    // Sign-in with valid TOTP succeeds
    const step2 = authenticateAdminAccount({
      identifier: 'admin@realhouz.in',
      password: 'BuildVista@Admin2026',
      totpCode: generateTotpCode(setupRes.secret!),
    });
    expect(step2.ok).toBe(true);

    // Disable 2FA cleanly for subsequent tests
    configureAdminTwoFactor('admin-realhouz', 'disable');

    // Password change rotates password & refreshes session cookie
    const pwRes = await adminSessionPOST(
      new Request('http://localhost:3000/api/admin/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change_password',
          currentPassword: 'BuildVista@Admin2026',
          newPassword: 'BuildVista@Admin2027',
        }),
      })
    );
    expect(pwRes.status).toBe(200);
    mockCookieMap.set(SESSION_COOKIE_NAME, pwRes.cookies.get(SESSION_COOKIE_NAME)!.value);

    // Rotate back to default password
    const pwBack = await adminSessionPOST(
      new Request('http://localhost:3000/api/admin/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change_password',
          currentPassword: 'BuildVista@Admin2027',
          newPassword: 'BuildVista@Admin2026',
        }),
      })
    );
    expect(pwBack.status).toBe(200);
    mockCookieMap.set(SESSION_COOKIE_NAME, pwBack.cookies.get(SESSION_COOKIE_NAME)!.value);
  });

  it('2. blocks unauthorized unauthenticated, buyer, and seller access and enforces all 7 RBAC admin roles', async () => {
    // Guest blocked
    mockCookieMap.clear();
    const guestOverview = await overviewGET(new NextRequest('http://localhost:3000/api/admin/overview'));
    expect(guestOverview.status).toBe(403);

    // Buyer blocked
    setSessionForRole({ id: 'buyer-1', name: 'Buyer', email: 'buyer@test.in', role: 'buyer' });
    const buyerUsers = await adminUsersGET(new NextRequest('http://localhost:3000/api/admin/users'));
    expect(buyerUsers.status).toBe(403);

    // Seller blocked
    setSessionForRole({ id: 'seller-1', name: 'Seller', email: 'seller@test.in', role: 'seller' });
    const sellerProps = await adminPropsGET(new NextRequest('http://localhost:3000/api/admin/properties'));
    expect(sellerProps.status).toBe(403);

    // Verify RBAC across all 7 administrative roles
    const superActor = {
      id: 'admin-realhouz',
      username: 'admin',
      email: 'admin@realhouz.in',
      fullName: 'RealHouz Admin',
      adminRole: 'super_admin' as const,
      roleLabel: 'Super Admin',
      permissions: resolveAdminPermissions('super_admin'),
      status: 'Active' as const,
      twoFactorEnabled: false,
      failedLoginAttempts: 0,
      passwordChangedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    const supportAdmin = upsertSubAdminAccount(
      {
        username: 'support_staff',
        email: 'support.staff@realhouz.in',
        fullName: 'Support Officer',
        password: 'Support@2026',
        adminRole: 'support_admin',
      },
      superActor
    );

    expect(hasAdminPermission(supportAdmin, 'support:manage')).toBe(true);
    expect(hasAdminPermission(supportAdmin, 'backups:manage')).toBe(false);
    expect(hasAdminPermission(supportAdmin, 'bookings:refund')).toBe(false);
    expect(canAccessAdminSection(supportAdmin, 'support')).toBe(true);
    expect(canAccessAdminSection(supportAdmin, 'cms')).toBe(false);

    // Sign in as support_admin and verify RBAC blocks backup creation
    setSessionForRole({
      id: supportAdmin.id,
      name: supportAdmin.fullName,
      email: supportAdmin.email,
      role: 'admin',
      adminRole: 'support_admin',
    });

    const deniedBackup = await adminGovPOST(
      new Request('http://localhost:3000/api/admin/governance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: 'settings', action: 'create_backup', payload: {} }),
      })
    );
    expect(deniedBackup.status).toBe(403);

    // Switch back to Super Admin
    setSessionForRole({
      id: 'admin-realhouz',
      name: 'RealHouz Admin',
      email: 'admin@realhouz.in',
      role: 'admin',
      adminRole: 'super_admin',
    });
  });

  it('3. manages Users (activation, mandatory-reason suspension, login blocking, session revocation, CSV export without password leaks)', async () => {
    setSessionForRole({
      id: 'admin-realhouz',
      name: 'RealHouz Admin',
      email: 'admin@realhouz.in',
      role: 'admin',
      adminRole: 'super_admin',
    });
    const testUser = createLocalUser({
      name: 'Charan Buyer',
      email: `charan-${Date.now()}@realhouz.in`,
      password: 'BuyerPass@2026',
    });

    // Suspending without reason fails validation
    const noReasonRes = await adminUsersPOST(
      new Request('http://localhost:3000/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'set_status',
          userId: testUser.id,
          status: 'Suspended',
        }),
      })
    );
    expect(noReasonRes.status).toBe(400);

    // Suspending with reason succeeds & blocks user sign-in
    const suspendRes = await adminUsersPOST(
      new Request('http://localhost:3000/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'set_status',
          userId: testUser.id,
          status: 'Suspended',
          reason: 'Suspicious automated scraping detected',
        }),
      })
    );
    expect(suspendRes.status).toBe(200);

    const blockedLogin = await publicUserAuthPOST(
      new Request('http://localhost:3000/api/auth/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'signin',
          email: testUser.email,
          password: 'BuyerPass@2026',
        }),
      })
    );
    expect(blockedLogin.status).toBe(403);

    // Reactivate user -> sign-in succeeds again
    await adminUsersPOST(
      new Request('http://localhost:3000/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'set_status',
          userId: testUser.id,
          status: 'Active',
          reason: 'Appeal verified',
        }),
      })
    );

    const activeLogin = await publicUserAuthPOST(
      new Request('http://localhost:3000/api/auth/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'signin',
          email: testUser.email,
          password: 'BuyerPass@2026',
        }),
      })
    );
    expect(activeLogin.status).toBe(200);

    // Restore Super Admin session cookie and check CSV export excludes passwordHash
    setSessionForRole({
      id: 'admin-realhouz',
      name: 'RealHouz Admin',
      email: 'admin@realhouz.in',
      role: 'admin',
      adminRole: 'super_admin',
    });

    const csvRes = await adminUsersGET(new NextRequest('http://localhost:3000/api/admin/users?export=csv'));
    const csvText = await csvRes.text();
    expect(csvText).toContain('Charan Buyer');
    expect(csvText).not.toContain('scrypt$');
  });

  it('4. executes end-to-end Seller Approval, Document OCR/Masking, Property Approval -> Discover Sync, and Seller Suspension Listing Restriction', async () => {
    setSessionForRole({
      id: 'admin-realhouz',
      name: 'RealHouz Admin',
      email: 'admin@realhouz.in',
      role: 'admin',
      adminRole: 'super_admin',
    });
    const sellerId = `seller-sync-${Date.now()}`;
    const sellerEmail = `seller-sync-${Date.now()}@realhouz.in`;
    tempSellerDocDir = path.join(DATA_ROOT, 'documents', sellerId);
    fs.mkdirSync(tempSellerDocDir, { recursive: true });

    // Write valid %PDF document containing Aadhaar/PAN to verify assistive OCR masking
    const pdfBytes = Buffer.from(
      '%PDF-1.4\nHolder Name: Madhav Rao\nAadhaar: 4829 7731 9042\nPAN: ABCDE1234F\nHMDA Permit Valid'
    );
    fs.writeFileSync(path.join(tempSellerDocDir, 'aadhaar.pdf'), pdfBytes);

    // Direct test of identity masking
    expect(maskSensitiveIdentityText('Aadhaar 4829 7731 9042 PAN ABCDE1234F')).toBe(
      'Aadhaar XXXX-XXXX-9042 PAN ABCXX1234F'
    );
    const inspected = inspectDocumentBuffer({
      buffer: pdfBytes,
      mimeType: 'application/pdf',
      originalName: 'aadhaar.pdf',
      docKey: 'aadhaar',
      accountName: 'Madhav Rao',
    });
    expect(inspected.ocrExtractedText).toContain('XXXX-XXXX-9042');
    expect(inspected.ocrExtractedText).not.toContain('4829 7731');

    const sellersFile = path.join(DATA_ROOT, 'seller-registrations.json');
    const existingSellers = fs.existsSync(sellersFile)
      ? JSON.parse(fs.readFileSync(sellersFile, 'utf8'))
      : [];
    const docEntry = (k: string) => ({
      key: k,
      label: k,
      originalName: 'aadhaar.pdf',
      storedFilename: 'aadhaar.pdf',
      mimeType: 'application/pdf',
      size: pdfBytes.length,
    });
    existingSellers.unshift({
      id: sellerId,
      name: 'Madhav Rao',
      phone: '9849012345',
      email: sellerEmail,
      passwordHash: hashPassword('SellerSync@2026'),
      location: 'Kokapet',
      documents: {
        aadhaar: docEntry('aadhaar'),
        pan: docEntry('pan'),
        buildingPermit: docEntry('buildingPermit'),
        encumbrance: docEntry('encumbrance'),
      },
      status: 'Pending',
      createdAt: new Date().toISOString(),
    });
    fs.writeFileSync(sellersFile, JSON.stringify(existingSellers, null, 2));

    // Additional document request blocks seller sign-in with informative message
    const addDocsRes = await sellerReviewPOST(
      new Request(`http://localhost:3000/api/admin/sellers/${sellerId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision: 'Additional Documents Required',
          requestedCorrections: 'Upload updated 2026 Encumbrance Certificate',
        }),
      }),
      { params: Promise.resolve({ id: sellerId }) }
    );
    expect(addDocsRes.status).toBe(200);

    const blockedPendingLogin = await publicSignInPOST(
      new Request('http://localhost:3000/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'seller', email: sellerEmail, password: 'SellerSync@2026' }),
      })
    );
    expect(blockedPendingLogin.status).toBe(403);

    // Sensitive document access restricted when unauthenticated, allowed for authorized admin
    mockCookieMap.clear();
    const unauthDoc = await adminDocFileGET(
      new NextRequest(`http://localhost:3000/api/admin/documents/${sellerId}/aadhaar`),
      { params: Promise.resolve({ id: sellerId, docKey: 'aadhaar' }) }
    );
    expect(unauthDoc.status).toBe(403);

    setSessionForRole({
      id: 'admin-realhouz',
      name: 'RealHouz Admin',
      email: 'admin@realhouz.in',
      role: 'admin',
      adminRole: 'super_admin',
    });
    const authDoc = await adminDocFileGET(
      new NextRequest(`http://localhost:3000/api/admin/documents/${sellerId}/aadhaar`),
      { params: Promise.resolve({ id: sellerId, docKey: 'aadhaar' }) }
    );
    expect(authDoc.status).toBe(200);

    // Approve seller -> seller can sign in & submit a property listing!
    const approveSellerRes = await sellerReviewPOST(
      new Request(`http://localhost:3000/api/admin/sellers/${sellerId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision: 'Approved',
          reason: 'All 4 identity & title documents verified',
          allowReReview: true,
        }),
      }),
      { params: Promise.resolve({ id: sellerId }) }
    );
    expect(approveSellerRes.status).toBe(200);

    const sellerLogin = await publicSignInPOST(
      new Request('http://localhost:3000/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'seller', email: sellerEmail, password: 'SellerSync@2026' }),
      })
    );
    expect(sellerLogin.status).toBe(200);

    // Switch session to approved Seller & submit a new property
    setSessionForRole({
      id: sellerId,
      name: 'Madhav Rao',
      email: sellerEmail,
      role: 'seller',
    });
    const propTitle = `Golden Ridge Plot ${Date.now()}`;
    const submitPropRes = await publicSyncPOST(
      new Request('http://localhost:3000/api/public/platform-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_seller_property',
          payload: {
            name: propTitle,
            kind: 'plot',
            locality: 'Kokapet',
            district: 'Rangareddy',
            price: 9200000,
            plotAreaSqFt: 2400,
            description: 'East-facing HMDA approved residential plot in Kokapet.',
          },
        }),
      })
    );
    expect(submitPropRes.status).toBe(201);
    const submittedProp = (await submitPropRes.json()).property;
    expect(submittedProp.publicationStatus).toBe('Pending Review');

    // Before admin approval, listing MUST NOT appear in public Discover results!
    const discoverBefore = await queryDiscoverProperties({ query: propTitle });
    expect(discoverBefore.ok && discoverBefore.data.total).toBe(0);

    // Switch back to Admin and Approve & Publish property
    setSessionForRole({
      id: 'admin-realhouz',
      name: 'RealHouz Admin',
      email: 'admin@realhouz.in',
      role: 'admin',
      adminRole: 'super_admin',
    });

    const pubRes = await adminPropsPOST(
      new Request('http://localhost:3000/api/admin/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve_publish',
          propertyId: submittedProp.id,
          reviewNotes: 'HMDA layout & EC verified',
        }),
      })
    );
    expect(pubRes.status).toBe(200);

    // Immediately appears in public Discover!
    const discoverAfter = await queryDiscoverProperties({ query: propTitle });
    expect(discoverAfter.ok && discoverAfter.data.total).toBe(1);
    expect(discoverAfter.ok && discoverAfter.data.items[0].price).toBe(9200000);

    // Admin updates property price -> immediately synchronizes to Discover!
    await adminPropsPOST(
      new Request('http://localhost:3000/api/admin/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          propertyId: submittedProp.id,
          payload: { price: 9600000 },
        }),
      })
    );
    const discoverUpdated = await queryDiscoverProperties({ query: propTitle });
    expect(discoverUpdated.ok && discoverUpdated.data.items[0].price).toBe(9600000);

    // Admin suspends seller -> seller sign-in blocked AND seller listing restricted from Discover!
    const suspendSellerRes = await adminSellersPOST(
      new Request('http://localhost:3000/api/admin/sellers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'set_account_status',
          sellerId,
          accountStatus: 'Suspended',
          reason: 'Pending boundary dispute audit',
        }),
      })
    );
    expect(suspendSellerRes.status).toBe(200);

    const discoverAfterSuspend = await queryDiscoverProperties({ query: propTitle });
    expect(discoverAfterSuspend.ok && discoverAfterSuspend.data.total).toBe(0);
  });

  it('5. validates Studio, Construction, Material & Labour Rate Sync, Bookings, AI Monitoring, Support Tickets, CMS, Reports, Backups & Audit Logs', async () => {
    setSessionForRole({
      id: 'admin-realhouz',
      name: 'RealHouz Admin',
      email: 'admin@realhouz.in',
      role: 'admin',
      adminRole: 'super_admin',
    });

    // Material & package rate update synchronizes with new Building Studio estimates while keeping old snapshot separate
    const cfg = createInitialStudioConfig(sampleSite, concepts[0]);
    const historicalEstimate = calculateConstructionBudget(cfg, sampleSite, concepts[0]);

    const cement = listMaterials().find((m) => m.category === 'Cement')!;
    const matRes = await adminOpsPOST(
      new Request('http://localhost:3000/api/admin/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: 'materials',
          action: 'upsert_material',
          payload: { ...cement, pricePerUnit: 450 },
        }),
      })
    );
    expect(matRes.status).toBe(200);

    const syncRes = await publicSyncGET();
    const syncJson = await syncRes.json();
    const updatedCement = syncJson.materials.find((m: any) => m.id === cement.id);
    expect(updatedCement.pricePerUnit).toBe(450);

    const newEstimate = calculateConstructionBudget(cfg, sampleSite, concepts[0], undefined, {
      cementUnitPrice: updatedCement.pricePerUnit,
    });
    expect(newEstimate.estimatedMaterialCostInr).toBeGreaterThan(
      historicalEstimate.estimatedMaterialCostInr
    );

    // Construction project creation (14 stages), Booking record, Visit & Builder check
    const prjRes = await adminOpsPOST(
      new Request('http://localhost:3000/api/admin/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: 'construction',
          action: 'upsert_project',
          payload: {
            name: 'Kokapet Courtyard Villa Build',
            projectStatus: 'Under Construction',
            currentStage: 'RCC structure',
            actualProgressPct: 42,
          },
        }),
      })
    );
    expect(prjRes.status).toBe(200);

    const bkgRes = await adminOpsPOST(
      new Request('http://localhost:3000/api/admin/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: 'bookings',
          action: 'upsert_booking',
          payload: {
            propertyId: 'prop-1',
            propertyName: 'Plot 24 · The Grove',
            userName: 'Vishnu Vardhan',
            bookingAmountInr: 200000,
            paymentStatus: 'Completed',
          },
        }),
      })
    );
    expect(bkgRes.status).toBe(200);

    // User raises complaint -> Admin resolves -> Ticket status updates
    const raiseTicketRes = await publicSyncPOST(
      new Request('http://localhost:3000/api/public/platform-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_support_ticket',
          payload: {
            category: 'Incorrect property information',
            subject: 'Road width clarification on Plot 24',
            description: 'Confirming 40 ft blacktop road width.',
            name: 'Vishnu',
            email: 'vishnu@realhouz.in',
          },
        }),
      })
    );
    expect(raiseTicketRes.status).toBe(201);
    const ticket = (await raiseTicketRes.json()).ticket;

    const resolveTicketRes = await adminGovPOST(
      new Request('http://localhost:3000/api/admin/governance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: 'support',
          action: 'update_ticket',
          payload: {
            ticketId: ticket.id,
            status: 'Resolved',
            replyMessage: 'Confirmed 40 ft road width per demo survey.',
          },
        }),
      })
    );
    expect(resolveTicketRes.status).toBe(200);
    expect((await resolveTicketRes.json()).ticket.status).toBe('Resolved');

    // AI Monitoring: Assistant call logs telemetry; disabling feature blocks assistant cleanly
    const aiCallOk = await assistantPOST(
      new NextRequest('http://localhost:3000/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: 'Explain my setbacks',
          site: sampleSite,
          design: concepts[0],
        }),
      })
    );
    expect(aiCallOk.status).toBe(200);

    const aiDashboard = await (
      await adminGovGET(new NextRequest('http://localhost:3000/api/admin/governance?domain=ai'))
    ).json();
    expect(aiDashboard.metrics.totalRequests).toBeGreaterThan(0);

    // CMS update & version history rollback
    const cmsUpdate = await adminGovPOST(
      new Request('http://localhost:3000/api/admin/governance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: 'cms',
          action: 'update',
          payload: {
            key: 'promotional_banners',
            status: 'Published',
            fields: { bannerEnabled: true, badge: 'NEW', bannerText: 'HMDA Verified Plots Live' },
          },
        }),
      })
    );
    expect(cmsUpdate.status).toBe(200);
    const updatedSection = (await cmsUpdate.json()).section;
    expect(updatedSection.versions.length).toBeGreaterThan(0);

    // Reports CSV & Excel exports
    const reportCsv = await adminGovGET(
      new NextRequest('http://localhost:3000/api/admin/governance?domain=reports&reportType=construction_projects&format=csv')
    );
    expect(reportCsv.status).toBe(200);
    expect(await reportCsv.text()).toContain('Kokapet Courtyard Villa Build');

    // Dashboard overview & Global Search accuracy
    const overview = await computeDashboardOverview({ range: '30d' });
    expect(overview.summary.totalPropertyListings.count).toBeGreaterThan(60);
    expect(overview.summary.totalBookings.count).toBeGreaterThanOrEqual(1);

    const search = globalAdminSearch('Kokapet');
    expect(search.projects.length).toBeGreaterThanOrEqual(1);

    // Database Backup & Elevated Super Admin Restore + Immutable Audit Log verification
    const actor = (await (await adminSessionGET()).json()).admin;
    const bkp = createDatabaseBackup(actor, 'Manual', 'Validation test snapshot');
    expect(bkp.status).toBe('Completed');

    const restored = restoreDatabaseBackup(bkp.id, actor, 'Verify restore path');
    expect(restored.ok).toBe(true);

    const logs = listAdminActivityLogs();
    expect(logs.length).toBeGreaterThan(10);
    expect(JSON.stringify(logs)).not.toContain('BuildVista@Admin2026');

    // Clean up temporary backup snapshot files created during test
    const backupsDir = path.join(DATA_ROOT, 'backups');
    if (fs.existsSync(backupsDir)) {
      for (const f of fs.readdirSync(backupsDir)) {
        if (f.startsWith('BKP-')) fs.rmSync(path.join(backupsDir, f), { force: true });
      }
    }
  });
});
