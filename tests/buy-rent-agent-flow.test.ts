import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  pgQuery,
  getSessionUserMock,
  sendTransactionalEmailMock,
} = vi.hoisted(() => ({
  pgQuery: vi.fn(),
  getSessionUserMock: vi.fn(),
  sendTransactionalEmailMock: vi.fn(),
}));

vi.mock('@/lib/agents/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/agents/db')>();
  return {
    ...actual,
    db: () => ({ query: pgQuery }),
  };
});

vi.mock('@/lib/auth-server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth-server')>();
  return {
    ...actual,
    getSessionUser: getSessionUserMock,
  };
});

vi.mock('@/lib/mailer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/mailer')>();
  return {
    ...actual,
    sendTransactionalEmail: sendTransactionalEmailMock,
  };
});

import {
  BUY_CATEGORY_OPTIONS,
  RENT_CATEGORY_OPTIONS,
  matchesBuyCategory,
  matchesRentCategory,
} from '@/lib/buy-rent-catalog';
import { loadDiscoverCatalog } from '@/lib/discover-server';
import { POST as requestCallPost } from '@/app/api/properties/[id]/request-call/route';
import { GET as agentInboxGet, PATCH as agentInboxPatch } from '@/app/api/agents/inbox/route';

interface MockRequestRow {
  id: string;
  agent_id: string;
  kind: 'callback' | 'enquiry' | 'appointment';
  name: string;
  email: string;
  mobile: string;
  property_id: string;
  property_title: string;
  property_type: string;
  property_location: string;
  property_price: string;
  agent_name: string;
  agent_email: string;
  status: 'Pending' | 'Contacted' | 'Completed' | 'Cancelled';
  message: string;
  requirements: string;
  preferred_date: string | null;
  preferred_time: string | null;
  purpose: string | null;
  created_at: string;
  updated_at: string;
}

describe('Buy & Rent Catalog Separation, Property-Agent Mapping & Request-a-Call Workflow', () => {
  const agentA = {
    id: '11111111-2222-4333-8444-555555555555',
    name: 'Anthati Vardhan',
    email: 'vardhan.agent@realhouz.test',
    mobile: '9876543210',
    agent_type: 'Individual Broker',
    agency: 'Vardhan Estates',
    experience: 5,
    city: 'Hyderabad',
    locations: ['Kokapet', 'Gachibowli', 'Financial District'],
    languages: ['Telugu', 'Hindi', 'English'],
    specializations: ['Residential plots', 'Villas', 'Apartments', 'Rentals'],
    demo: false,
    status: 'APPROVED',
    rera_id: 'TSRERA-A-9901',
    authority: 'Telangana RERA',
    approved_at: '2026-12-01T10:00:00.000Z',
    has_photo: true,
    linked_count: 2,
    completed_requests: 7,
  };

  const agentB = {
    id: '66666666-7777-4888-8999-000000000000',
    name: 'Priya Deshmukh',
    email: 'priya.agent@realhouz.test',
    mobile: '9812345678',
    agent_type: 'Agency',
    agency: 'Deccan Crest Realty',
    experience: 8,
    city: 'Hyderabad',
    locations: ['Jubilee Hills', 'Banjara Hills'],
    languages: ['English', 'Telugu'],
    specializations: ['Villas', 'Commercial properties', 'Rentals'],
    demo: false,
    status: 'APPROVED',
    rera_id: 'TSRERA-A-9902',
    authority: 'Telangana RERA',
    approved_at: '2026-12-02T10:00:00.000Z',
    has_photo: false,
    linked_count: 1,
    completed_requests: 11,
  };

  let storedLinks: Array<{ agent_id: string; property_id: string }> = [];
  let storedRequests: MockRequestRow[] = [];
  let storedNotifications: Array<{ agent_id: string; recipient: string; subject: string }> = [];

  beforeEach(() => {
    process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:5432/realhouz_test';
    vi.clearAllMocks();
    storedLinks = [
      { agent_id: agentA.id, property_id: 'rh-buy-apt-kokapet-01' },
      { agent_id: agentB.id, property_id: 'rh-rent-house-jubilee-01' },
    ];
    storedRequests = [];
    storedNotifications = [];

    sendTransactionalEmailMock.mockResolvedValue({
      status: 'sent',
      provider: 'smtp',
      messageId: '<callback-msg-1@realhouz.test>',
    });

    pgQuery.mockImplementation(async (sql: string, params: any[] = []) => {
      const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();

      if (normalized.startsWith('alter table realhouz_partners.requests')) {
        return { rowCount: 0, rows: [] };
      }

      if (
        normalized.includes('from realhouz_partners.applications a') &&
        normalized.includes("where a.status = 'approved'") &&
        !normalized.includes('where a.id = $1')
      ) {
        return { rowCount: 2, rows: [agentA, agentB] };
      }

      if (normalized.includes('select pl.agent_id, pl.property_id')) {
        return { rowCount: storedLinks.length, rows: [...storedLinks] };
      }

      if (normalized.startsWith('insert into realhouz_partners.property_links')) {
        const [agId, propId] = params;
        if (!storedLinks.some((l) => l.property_id === propId)) {
          storedLinks.push({ agent_id: agId, property_id: propId });
        }
        return { rowCount: 1, rows: [] };
      }

      if (normalized.startsWith('insert into realhouz_partners.requests')) {
        const row: MockRequestRow = {
          id: `req-${storedRequests.length + 1}`,
          agent_id: params[0],
          kind: 'callback',
          name: params[1],
          email: params[2],
          mobile: params[3],
          property_id: params[4],
          property_title: params[5],
          property_type: params[6],
          property_location: params[7],
          property_price: params[8],
          agent_name: params[9],
          agent_email: params[10],
          status: 'Pending',
          message: params[11],
          requirements: params[12],
          preferred_date: null,
          preferred_time: null,
          purpose: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        storedRequests.unshift(row);
        return { rowCount: 1, rows: [{ id: row.id, created_at: row.created_at }] };
      }

      if (normalized.startsWith('insert into realhouz_partners.notifications')) {
        storedNotifications.push({
          agent_id: params[0],
          recipient: params[1],
          subject: params[2],
        });
        return { rowCount: 1, rows: [] };
      }

      if (normalized.includes('where a.id = $1 and a.status = \'approved\'')) {
        const [id, approval] = params;
        const match = [agentA, agentB].find((a) => a.id === id && a.approved_at === approval);
        if (!match) return { rowCount: 0, rows: [] };
        return {
          rowCount: 1,
          rows: [
            {
              ...match,
              property_ids: storedLinks
                .filter((l) => l.agent_id === match.id)
                .map((l) => l.property_id),
            },
          ],
        };
      }

      if (normalized.includes('where id = $1 and status = \'approved\'')) {
        const [id, approval] = params;
        const match = [agentA, agentB].find((a) => a.id === id && a.approved_at === approval);
        return match ? { rowCount: 1, rows: [{ id: match.id }] } : { rowCount: 0, rows: [] };
      }

      if (normalized.includes('from realhouz_partners.requests r where r.agent_id = $1')) {
        const [agId] = params;
        const rows = storedRequests.filter((r) => r.agent_id === agId);
        return { rowCount: rows.length, rows };
      }

      if (normalized.startsWith('update realhouz_partners.requests set status = $3')) {
        const [reqId, agId, nextStatus] = params;
        const target = storedRequests.find((r) => r.id === reqId && r.agent_id === agId);
        if (!target) return { rowCount: 0, rows: [] };
        target.status = nextStatus;
        target.updated_at = new Date().toISOString();
        return { rowCount: 1, rows: [{ id: target.id, status: target.status }] };
      }

      return { rowCount: 0, rows: [] };
    });
  });

  it('1. keeps Buy and Rent catalogs strictly separated and populates every mega-menu category', async () => {
    const { items } = await loadDiscoverCatalog();
    const buyItems = items.filter((p) => p.purpose === 'Buy');
    const rentItems = items.filter((p) => p.purpose === 'Rent');

    expect(buyItems.length).toBeGreaterThan(40);
    expect(rentItems.length).toBeGreaterThan(10);
    expect(buyItems.every((p) => p.purpose === 'Buy')).toBe(true);
    expect(rentItems.every((p) => p.purpose === 'Rent')).toBe(true);

    for (const cat of BUY_CATEGORY_OPTIONS) {
      const matched = buyItems.filter((p) => matchesBuyCategory(p, cat.slug));
      expect(matched.length, `Buy category ${cat.slug}`).toBeGreaterThan(0);
    }

    for (const cat of RENT_CATEGORY_OPTIONS) {
      const matched = rentItems.filter((p) => matchesRentCategory(p, cat.slug));
      expect(matched.length, `Rent category ${cat.slug}`).toBeGreaterThan(0);
    }

    // Verify rental-specific metadata (deposit, availability, preferred tenant)
    for (const r of rentItems) {
      expect(r.securityDeposit).toBeGreaterThan(0);
      expect(Boolean(r.availableFrom)).toBe(true);
      expect(Boolean(r.preferredTenant)).toBe(true);
    }
  });

  it('2. validates Request a Call inputs and rejects malformed email or non-Indian mobile numbers', async () => {
    const badMobileReq = new NextRequest(
      'http://localhost:3000/api/properties/rh-buy-apt-kokapet-01/request-call',
      {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Rohan Sharma',
          email: 'rohan@example.com',
          mobile: '12345',
        }),
      },
    );
    const badMobileRes = await requestCallPost(badMobileReq, {
      params: Promise.resolve({ id: 'rh-buy-apt-kokapet-01' }),
    });
    expect(badMobileRes.status).toBe(400);

    const badEmailReq = new NextRequest(
      'http://localhost:3000/api/properties/rh-buy-apt-kokapet-01/request-call',
      {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Rohan Sharma',
          email: 'not-an-email',
          mobile: '9876543210',
        }),
      },
    );
    const badEmailRes = await requestCallPost(badEmailReq, {
      params: Promise.resolve({ id: 'rh-buy-apt-kokapet-01' }),
    });
    expect(badEmailRes.status).toBe(400);
    expect(sendTransactionalEmailMock).not.toHaveBeenCalled();
  });

  it('3. executes complete Buy & Rent Request-a-Call flow: saves to DB, emails assigned agent, isolates Agent Dashboard, and updates status', async () => {
    // Submit Buy callback request -> assigned to Agent A
    const buyReq = new NextRequest(
      'http://localhost:3000/api/properties/rh-buy-apt-kokapet-01/request-call',
      {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Ananya Rao',
          email: 'ananya.buyer@example.com',
          mobile: '+91 9848012345',
        }),
      },
    );
    const buyRes = await requestCallPost(buyReq, {
      params: Promise.resolve({ id: 'rh-buy-apt-kokapet-01' }),
    });
    expect(buyRes.status).toBe(201);
    const buyJson = await buyRes.json();
    expect(buyJson.emailStatus).toBe('sent');
    expect(buyJson.request).toMatchObject({
      agentId: agentA.id,
      agentName: 'Anthati Vardhan',
      agentEmail: 'vardhan.agent@realhouz.test',
      customerName: 'Ananya Rao',
      customerEmail: 'ananya.buyer@example.com',
      propertyId: 'rh-buy-apt-kokapet-01',
      propertyTitle: 'Aurelia Sky Residences · 3 BHK',
      status: 'Pending',
    });

    // Verify email went directly to Agent A (not general admin or Agent B)
    expect(sendTransactionalEmailMock).toHaveBeenCalledTimes(1);
    expect(sendTransactionalEmailMock.mock.calls[0][0]).toMatchObject({
      to: 'vardhan.agent@realhouz.test',
      subject: expect.stringContaining('Aurelia Sky Residences · 3 BHK'),
    });
    expect(sendTransactionalEmailMock.mock.calls[0][0].text).toContain('Ananya Rao');
    expect(sendTransactionalEmailMock.mock.calls[0][0].text).toContain('+91 9848012345');

    // Submit Rent callback request -> assigned to Agent B
    const rentReq = new NextRequest(
      'http://localhost:3000/api/properties/rh-rent-house-jubilee-01/request-call',
      {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Karthik Menon',
          email: 'karthik.tenant@example.com',
          mobile: '9988776655',
        }),
      },
    );
    const rentRes = await requestCallPost(rentReq, {
      params: Promise.resolve({ id: 'rh-rent-house-jubilee-01' }),
    });
    expect(rentRes.status).toBe(201);
    expect(sendTransactionalEmailMock).toHaveBeenCalledTimes(2);
    expect(sendTransactionalEmailMock.mock.calls[1][0].to).toBe('priya.agent@realhouz.test');
    expect(sendTransactionalEmailMock.mock.calls[1][0].text).toContain('/ month');

    // Agent A signs in and views Agent Dashboard inbox: sees ONLY Agent A's request
    getSessionUserMock.mockResolvedValue({
      role: 'agent',
      id: agentA.id,
      email: agentA.email,
      name: agentA.name,
      agentApproval: agentA.approved_at,
    });
    const inboxARes = await agentInboxGet();
    expect(inboxARes.status).toBe(200);
    const inboxA = await inboxARes.json();
    expect(inboxA.requests).toHaveLength(1);
    expect(inboxA.requests[0].customerName).toBe('Ananya Rao');

    // Agent A CANNOT update Agent B's enquiry (RBAC isolation)
    const rentRequestId = storedRequests.find((r) => r.agent_id === agentB.id)!.id;
    const forbiddenPatch = await agentInboxPatch(
      new Request('http://localhost:3000/api/agents/inbox', {
        method: 'PATCH',
        body: JSON.stringify({ requestId: rentRequestId, status: 'Contacted' }),
      }),
    );
    expect(forbiddenPatch.status).toBe(404);

    // Agent A updates their own enquiry status: Pending -> Contacted -> Completed
    const ownRequestId = inboxA.requests[0].id;
    const contactedPatch = await agentInboxPatch(
      new Request('http://localhost:3000/api/agents/inbox', {
        method: 'PATCH',
        body: JSON.stringify({ requestId: ownRequestId, status: 'Contacted' }),
      }),
    );
    expect(contactedPatch.status).toBe(200);
    expect(await contactedPatch.json()).toEqual({ id: ownRequestId, status: 'Contacted' });

    const completedPatch = await agentInboxPatch(
      new Request('http://localhost:3000/api/agents/inbox', {
        method: 'PATCH',
        body: JSON.stringify({ requestId: ownRequestId, status: 'Completed' }),
      }),
    );
    expect(completedPatch.status).toBe(200);
    expect(await completedPatch.json()).toEqual({ id: ownRequestId, status: 'Completed' });
  });
});
