import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth-server';
import { formatIndianCurrency } from '@/lib/buy-search';
import { getDataRoot } from '@/lib/data-dir';
import { loadDiscoverCatalog } from '@/lib/discover-server';
import type { DiscoverProperty } from '@/lib/discover-types';
import { buildBrandedRealHouzHtml, sendTransactionalEmail } from '@/lib/mailer';
import { getAdminCustomProperties } from '@/lib/admin-store';
import type { AdminPropertyRecord } from '@/lib/admin-types';
import { db, PartnerError } from './db';

export type CallRequestStatus = 'Pending' | 'Contacted' | 'Completed' | 'Cancelled';

export const callRequestStatuses: readonly CallRequestStatus[] = [
  'Pending',
  'Contacted',
  'Completed',
  'Cancelled',
] as const;

export const callRequestInputSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(160),
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
  mobile: z
    .string()
    .trim()
    .regex(/^(?:\+91[\s-]?)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
});

export interface AssignedPropertyAgent {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  designation: string;
  agentType: string;
  agency: string;
  experience: number;
  city: string;
  locations: string[];
  languages: string[];
  specializations: string[];
  hasPhoto: boolean;
  verified: boolean;
  demo: boolean;
  reraId: string | null;
  authority: string | null;
  activeListingsCount: number;
  propertiesHandledCount: number;
}

export interface AgentCallRequestRecord {
  id: string;
  kind: 'callback' | 'enquiry' | 'appointment';
  agentId: string;
  agentName: string;
  agentEmail: string;
  customerName: string;
  customerEmail: string;
  customerMobile: string;
  propertyId: string | null;
  propertyTitle: string;
  propertyType: string;
  propertyLocation: string;
  propertyPrice: string;
  status: CallRequestStatus;
  requirements?: string | null;
  message?: string | null;
  preferredDate?: string | null;
  preferredTime?: string | null;
  purpose?: string | null;
  createdAt: string;
  updatedAt: string;
}

let schemaUpgradePromise: Promise<void> | null = null;

export async function ensureRequestsSchema(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  if (!schemaUpgradePromise) {
    schemaUpgradePromise = (async () => {
      await db().query(`
        alter table realhouz_partners.requests
          add column if not exists status text not null default 'Pending'
            check (status in ('Pending', 'Contacted', 'Completed', 'Cancelled')),
          add column if not exists property_title text,
          add column if not exists property_type text,
          add column if not exists property_location text,
          add column if not exists property_price text,
          add column if not exists agent_name text,
          add column if not exists agent_email text,
          add column if not exists updated_at timestamptz not null default now();
        alter table realhouz_partners.requests drop constraint if exists requests_kind_check;
        alter table realhouz_partners.requests drop constraint if exists requests_check;
        alter table realhouz_partners.requests
          add constraint requests_kind_check
            check (kind in ('enquiry', 'appointment', 'callback'));
        alter table realhouz_partners.requests
          add constraint requests_check
            check (
              (kind = 'enquiry' and message is not null and requirements is not null) or
              (kind = 'appointment' and preferred_date is not null and preferred_time is not null and purpose is not null) or
              (kind = 'callback' and property_id is not null)
            );
        create index if not exists property_links_property_idx on realhouz_partners.property_links(property_id);
      `);
    })().catch(() => {
      schemaUpgradePromise = null;
      throw new Error('pg-unavailable');
    });
  }
  try {
    await schemaUpgradePromise;
    return true;
  } catch {
    return false;
  }
}

// Local JSON mirror for property-agent links & offline test environments
function linksFilePath(): string {
  return path.join(getDataRoot(), 'property-agent-links.json');
}

function localRequestsFilePath(): string {
  return path.join(getDataRoot(), 'agent-call-requests.json');
}

function readLocalLinks(): Record<string, string> {
  try {
    const p = linksFilePath();
    if (!fs.existsSync(p)) return {};
    return JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, string>;
  } catch {
    return {};
  }
}

function writeLocalLinks(links: Record<string, string>): void {
  const p = linksFilePath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = `${p}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(links, null, 2), 'utf8');
  fs.renameSync(tmp, p);
}

export function readLocalCallRequests(): AgentCallRequestRecord[] {
  try {
    const p = localRequestsFilePath();
    if (!fs.existsSync(p)) return [];
    return JSON.parse(fs.readFileSync(p, 'utf8')) as AgentCallRequestRecord[];
  } catch {
    return [];
  }
}

function writeLocalCallRequests(records: AgentCallRequestRecord[]): void {
  const p = localRequestsFilePath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = `${p}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(records, null, 2), 'utf8');
  fs.renameSync(tmp, p);
}

function updateCustomPropertyAssignedAgent(propertyId: string, agentId: string | undefined) {
  try {
    const list = getAdminCustomProperties();
    const idx = list.findIndex((p) => p.id === propertyId);
    if (idx === -1) return;
    const updated: AdminPropertyRecord[] = [...list];
    updated[idx] = { ...updated[idx], assignedAgentId: agentId };
    const p = path.join(getDataRoot(), 'admin-properties.json');
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const tmp = `${p}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(updated, null, 2), 'utf8');
    fs.renameSync(tmp, p);
  } catch {
    // non-fatal if custom property file does not exist
  }
}

function deterministicHash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function scoreAgentForProperty(
  agent: {
    city: string;
    locations: string[];
    specializations: string[];
  },
  property: Pick<DiscoverProperty, 'locality' | 'district' | 'kind' | 'purpose'>,
): number {
  let score = 0;
  const locLower = property.locality.toLowerCase();
  const distLower = property.district.toLowerCase();
  if (agent.locations.some((l) => l.toLowerCase().includes(locLower))) score += 10;
  if (
    agent.city.toLowerCase().includes(distLower) ||
    agent.city.toLowerCase() === 'hyderabad'
  ) {
    score += 4;
  }
  const specs = agent.specializations.map((s) => s.toLowerCase());
  if (property.purpose === 'Rent' && specs.some((s) => s.includes('rent'))) score += 5;
  if (property.kind === 'plot' && specs.some((s) => s.includes('plot'))) score += 5;
  if (property.kind === 'villa' && specs.some((s) => s.includes('villa'))) score += 5;
  if (property.kind === 'apartment' && specs.some((s) => s.includes('apartment'))) score += 5;
  if (
    (property.kind === 'office' || property.kind === 'shop') &&
    specs.some((s) => s.includes('commercial'))
  ) {
    score += 5;
  }
  return score;
}

interface RawAgentRow {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  agent_type: string;
  agency: string;
  experience: number;
  city: string;
  locations: string[];
  languages: string[];
  specializations: string[];
  demo: boolean;
  status: string;
  rera_id: string | null;
  authority: string | null;
  has_photo: boolean;
  linked_count: number;
  completed_requests: number;
}

async function fetchApprovedAgentsFromDb(): Promise<{
  agents: RawAgentRow[];
  linksByProperty: Map<string, string>;
} | null> {
  const ready = await ensureRequestsSchema();
  if (!ready) return null;
  try {
    const [agentsRes, linksRes] = await Promise.all([
      db().query<RawAgentRow>(`
        select a.id, a.name, a.email, a.mobile, a.agent_type, a.agency, a.experience,
               a.city, a.locations, a.languages, a.specializations, a.demo, a.status,
               a.rera_id, a.authority,
               exists(select 1 from realhouz_partners.files f where f.agent_id = a.id and f.kind = 'photo') as has_photo,
               (select count(*)::int from realhouz_partners.property_links pl where pl.agent_id = a.id) as linked_count,
               (select count(*)::int from realhouz_partners.requests r where r.agent_id = a.id and r.status = 'Completed') as completed_requests
        from realhouz_partners.applications a
        where a.status = 'APPROVED'
        order by a.demo asc, a.created_at asc, a.id asc
      `),
      db().query<{ agent_id: string; property_id: string }>(
        `select pl.agent_id, pl.property_id
         from realhouz_partners.property_links pl
         join realhouz_partners.applications a on a.id = pl.agent_id
         where a.status = 'APPROVED'`,
      ),
    ]);
    const linksByProperty = new Map<string, string>();
    for (const row of linksRes.rows) {
      linksByProperty.set(row.property_id, row.agent_id);
    }
    return { agents: agentsRes.rows, linksByProperty };
  } catch {
    return null;
  }
}

function toAssignedAgentDto(row: RawAgentRow, activeListingsOverride?: number): AssignedPropertyAgent {
  const activeCount = Math.max(1, activeListingsOverride ?? row.linked_count);
  const handled = row.completed_requests + Math.max(activeCount, row.experience * 4);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    mobile: row.mobile,
    designation: row.agency ? `${row.agent_type} · ${row.agency}` : row.agent_type,
    agentType: row.agent_type,
    agency: row.agency,
    experience: row.experience,
    city: row.city,
    locations: row.locations,
    languages: row.languages,
    specializations: row.specializations,
    hasPhoto: Boolean(row.has_photo),
    verified: row.status === 'APPROVED' && !row.demo,
    demo: Boolean(row.demo),
    reraId: row.rera_id,
    authority: row.authority,
    activeListingsCount: activeCount,
    propertiesHandledCount: handled,
  };
}

export async function resolvePropertyAgent(
  property: Pick<
    DiscoverProperty,
    'id' | 'locality' | 'district' | 'kind' | 'purpose' | 'assignedAgentId'
  >,
): Promise<AssignedPropertyAgent | null> {
  const localLinks = readLocalLinks();
  const preferredAgentId = property.assignedAgentId || localLinks[property.id];

  const pgData = await fetchApprovedAgentsFromDb();
  if (pgData && pgData.agents.length > 0) {
    // 1. Check explicit DB property_links or property.assignedAgentId
    const explicitId = pgData.linksByProperty.get(property.id) || preferredAgentId;
    if (explicitId) {
      const matched = pgData.agents.find((a) => a.id === explicitId);
      if (matched) {
        if (!pgData.linksByProperty.has(property.id) && !matched.demo) {
          await db()
            .query(
              'insert into realhouz_partners.property_links(agent_id, property_id) values ($1, $2) on conflict do nothing',
              [matched.id, property.id],
            )
            .catch(() => {});
        }
        return toAssignedAgentDto(matched, Math.max(1, matched.linked_count));
      }
    }

    // 2. Deterministically assign an approved real agent (or demo fallback if no real agent exists yet)
    const realAgents = pgData.agents.filter((a) => !a.demo);
    const pool = realAgents.length > 0 ? realAgents : pgData.agents;

    const scored = pool
      .map((agent) => ({
        agent,
        score: scoreAgentForProperty(agent, property),
      }))
      .sort((a, b) => b.score - a.score);

    const bestScore = scored[0].score;
    const topCandidates = scored.filter((s) => s.score === bestScore).map((s) => s.agent);
    const chosen = topCandidates[deterministicHash(property.id) % topCandidates.length];

    // Persist relationship in database for real approved agents so both sides stay synchronized
    if (!chosen.demo) {
      await db()
        .query(
          'insert into realhouz_partners.property_links(agent_id, property_id) values ($1, $2) on conflict do nothing',
          [chosen.id, property.id],
        )
        .catch(() => {});
      return toAssignedAgentDto(chosen, chosen.linked_count + 1);
    }

    return toAssignedAgentDto(chosen);
  }

  return null;
}

export async function assignAgentToProperty(
  propertyId: string,
  agentId: string | null,
): Promise<void> {
  const links = readLocalLinks();
  if (agentId) {
    links[propertyId] = agentId;
  } else {
    delete links[propertyId];
  }
  writeLocalLinks(links);
  updateCustomPropertyAssignedAgent(propertyId, agentId ?? undefined);

  const ready = await ensureRequestsSchema();
  if (!ready) return;

  if (!agentId) {
    await db().query('delete from realhouz_partners.property_links where property_id = $1', [
      propertyId,
    ]);
    return;
  }

  const check = await db().query(
    "select id from realhouz_partners.applications where id = $1 and status = 'APPROVED' and not demo",
    [agentId],
  );
  if (!check.rowCount) {
    throw new PartnerError(400, 'Select an approved RealHouz partner agent.');
  }

  await db().query('delete from realhouz_partners.property_links where property_id = $1', [
    propertyId,
  ]);
  await db().query(
    'insert into realhouz_partners.property_links(agent_id, property_id) values ($1, $2) on conflict do nothing',
    [agentId, propertyId],
  );
}

export function buildAgentCallbackEmail(params: {
  agentName: string;
  customerName: string;
  customerEmail: string;
  customerMobile: string;
  propertyTitle: string;
  propertyLocation: string;
  propertyType: string;
  propertyPrice: string;
  requestedAtIso: string;
  dashboardUrl: string;
}) {
  const formattedTime = new Date(params.requestedAtIso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const subject = `New Callback Request for ${params.propertyTitle} – RealHouz`;
  const paragraphs = [
    `Dear ${params.agentName},`,
    `${params.customerName} is interested in "${params.propertyTitle}" and has requested a callback from you on RealHouz.`,
    `Customer Name: ${params.customerName}`,
    `Customer Email: ${params.customerEmail}`,
    `Customer Mobile: ${params.customerMobile}`,
    `Property Title: ${params.propertyTitle}`,
    `Property Location: ${params.propertyLocation}`,
    `Property Type: ${params.propertyType}`,
    `Price / Monthly Rent: ${params.propertyPrice}`,
    `Request Date & Time: ${formattedTime} (IST)`,
    'Please reach out to the customer promptly and update the enquiry status in your RealHouz Agent Dashboard.',
  ];
  const text = `${paragraphs.join('\n\n')}\n\nAgent Dashboard: ${params.dashboardUrl}\n\nRegards,\nRealHouz Team`;
  const html = buildBrandedRealHouzHtml({
    title: 'New Customer Callback Request',
    paragraphs,
    ctaLabel: 'Open Agent Dashboard',
    ctaUrl: params.dashboardUrl,
    callout: `${params.propertyTitle} · ${params.propertyLocation} · ${params.propertyPrice}`,
  });
  return { subject, text, html };
}

export async function submitPropertyCallRequest(params: {
  propertyId: string;
  input: unknown;
  origin: string;
}): Promise<{
  request: AgentCallRequestRecord;
  emailStatus: 'sent' | 'failed' | 'unconfigured';
}> {
  const validated = callRequestInputSchema.parse(params.input);

  const catalog = await loadDiscoverCatalog();
  const property = catalog.items.find((p) => p.id === params.propertyId);
  if (!property) {
    throw new PartnerError(404, 'The requested property listing could not be found.');
  }

  const agent = await resolvePropertyAgent(property);
  if (!agent || agent.demo || !agent.email) {
    throw new PartnerError(
      409,
      'No active verified RealHouz agent is currently assigned to accept call requests for this listing.',
    );
  }

  const nowIso = new Date().toISOString();
  const propertyLocation = `${property.locality}, ${property.district}`;
  const propertyType = `${property.subCategory || property.kind} (${property.purpose})`;
  const propertyPrice =
    property.purpose === 'Rent'
      ? `${formatIndianCurrency(property.price)} / month`
      : formatIndianCurrency(property.price);

  let requestId: string = crypto.randomUUID();

  const ready = await ensureRequestsSchema();
  if (ready) {
    const inserted = await db().query<{ id: string; created_at: string }>(
      `insert into realhouz_partners.requests(
         agent_id, kind, name, email, mobile,
         property_id, property_title, property_type, property_location, property_price,
         agent_name, agent_email, status, message, requirements
       )
       values ($1, 'callback', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Pending', $12, $13)
       returning id, created_at::text`,
      [
        agent.id,
        validated.fullName,
        validated.email,
        validated.mobile,
        property.id,
        property.name,
        propertyType,
        propertyLocation,
        propertyPrice,
        agent.name,
        agent.email,
        `Callback requested for ${property.name}`,
        `${propertyType} in ${propertyLocation} (${propertyPrice})`,
      ],
    );
    requestId = inserted.rows[0].id;
  }

  const record: AgentCallRequestRecord = {
    id: requestId,
    kind: 'callback',
    agentId: agent.id,
    agentName: agent.name,
    agentEmail: agent.email,
    customerName: validated.fullName,
    customerEmail: validated.email,
    customerMobile: validated.mobile,
    propertyId: property.id,
    propertyTitle: property.name,
    propertyType,
    propertyLocation,
    propertyPrice,
    status: 'Pending',
    message: `Callback requested for ${property.name}`,
    requirements: `${propertyType} in ${propertyLocation} (${propertyPrice})`,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Mirror locally for instant consistency & offline test environments
  const existingLocal = readLocalCallRequests();
  writeLocalCallRequests([record, ...existingLocal.filter((r) => r.id !== record.id)]);

  // Send branded email notification directly to the assigned agent
  const dashboardUrl = `${params.origin.replace(/\/$/, '')}/agent-dashboard`;
  const mail = buildAgentCallbackEmail({
    agentName: agent.name,
    customerName: validated.fullName,
    customerEmail: validated.email,
    customerMobile: validated.mobile,
    propertyTitle: property.name,
    propertyLocation,
    propertyType,
    propertyPrice,
    requestedAtIso: nowIso,
    dashboardUrl,
  });

  const delivery = await sendTransactionalEmail({
    to: agent.email,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  });

  if (ready) {
    await db()
      .query(
        `insert into realhouz_partners.notifications(
           agent_id, recipient, subject, body, html, status, provider, provider_id, attempted_at
         )
         values ($1, $2, $3, $4, $5, $6, $7, $8, now())`,
        [
          agent.id,
          agent.email,
          mail.subject,
          mail.text,
          mail.html,
          delivery.status,
          delivery.provider,
          delivery.messageId ?? null,
        ],
      )
      .catch(() => {});
  }

  return {
    request: record,
    emailStatus: delivery.status,
  };
}

export interface AgentDashboardPayload {
  agent: {
    id: string;
    name: string;
    email: string;
    mobile: string;
    agentType: string;
    agency: string;
    city: string;
    experience: number;
    locations: string[];
    specializations: string[];
    reraId: string | null;
  };
  assignedProperties: Array<{
    id: string;
    name: string;
    purpose: 'Buy' | 'Rent';
    kind: string;
    subCategory?: string;
    locality: string;
    district: string;
    price: number;
    status: string;
    image: string;
  }>;
  requests: AgentCallRequestRecord[];
}

export async function getAuthenticatedAgentDashboard(): Promise<AgentDashboardPayload> {
  const session = await getSessionUser();
  if (session?.role !== 'agent') {
    throw new PartnerError(403, 'Sign in with an approved agent account.');
  }

  await ensureRequestsSchema();

  const agentRes = await db().query(
    `select a.id, a.name, a.email, a.mobile, a.agent_type, a.agency, a.city, a.experience,
            a.locations, a.specializations, a.rera_id,
            array(select pl.property_id from realhouz_partners.property_links pl where pl.agent_id = a.id) as property_ids
     from realhouz_partners.applications a
     where a.id = $1 and a.status = 'APPROVED' and not a.demo and a.approved_at = $2::timestamptz`,
    [session.id, session.agentApproval],
  );

  if (!agentRes.rowCount) {
    throw new PartnerError(403, 'Agent access is inactive. Please sign in again.');
  }

  const agentRow = agentRes.rows[0];
  const reqRes = await db().query(
    `select r.id, r.kind, r.agent_id, r.name, r.email, r.mobile,
            r.property_id, r.property_title, r.property_type, r.property_location, r.property_price,
            r.agent_name, r.agent_email,
            coalesce(r.status, 'Pending') as status,
            r.requirements, r.message,
            r.preferred_date::text as preferred_date,
            r.preferred_time::text as preferred_time,
            r.purpose,
            r.created_at::text as created_at,
            coalesce(r.updated_at, r.created_at)::text as updated_at
     from realhouz_partners.requests r
     where r.agent_id = $1
     order by r.created_at desc`,
    [session.id],
  );

  const catalog = await loadDiscoverCatalog();
  const catalogById = new Map(catalog.items.map((p) => [p.id, p]));
  const localLinks = readLocalLinks();

  const linkedIds = new Set<string>(agentRow.property_ids || []);
  for (const [propId, agId] of Object.entries(localLinks)) {
    if (agId === session.id) linkedIds.add(propId);
  }
  for (const item of catalog.items) {
    if (item.assignedAgentId === session.id) linkedIds.add(item.id);
  }

  const assignedProperties = Array.from(linkedIds)
    .map((pid) => catalogById.get(pid))
    .filter((p): p is DiscoverProperty => Boolean(p))
    .map((p) => ({
      id: p.id,
      name: p.name,
      purpose: p.purpose,
      kind: p.kind,
      subCategory: p.subCategory,
      locality: p.locality,
      district: p.district,
      price: p.price,
      status: p.status,
      image: p.image,
    }));

  const requests: AgentCallRequestRecord[] = reqRes.rows.map((r) => {
    const linkedProp = r.property_id ? catalogById.get(r.property_id) : undefined;
    const propPrice =
      r.property_price ||
      (linkedProp
        ? linkedProp.purpose === 'Rent'
          ? `${formatIndianCurrency(linkedProp.price)} / month`
          : formatIndianCurrency(linkedProp.price)
        : '—');
    return {
      id: r.id,
      kind: r.kind,
      agentId: r.agent_id,
      agentName: r.agent_name || agentRow.name,
      agentEmail: r.agent_email || agentRow.email,
      customerName: r.name,
      customerEmail: r.email,
      customerMobile: r.mobile,
      propertyId: r.property_id,
      propertyTitle:
        r.property_title ||
        linkedProp?.name ||
        (r.kind === 'appointment' ? 'General Consultation' : r.requirements || 'General Property Enquiry'),
      propertyType:
        r.property_type ||
        (linkedProp ? `${linkedProp.subCategory || linkedProp.kind} (${linkedProp.purpose})` : r.kind),
      propertyLocation:
        r.property_location ||
        (linkedProp ? `${linkedProp.locality}, ${linkedProp.district}` : agentRow.city),
      propertyPrice: propPrice,
      status: (r.status as CallRequestStatus) || 'Pending',
      requirements: r.requirements,
      message: r.message,
      preferredDate: r.preferred_date,
      preferredTime: r.preferred_time,
      purpose: r.purpose,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });

  return {
    agent: {
      id: agentRow.id,
      name: agentRow.name,
      email: agentRow.email,
      mobile: agentRow.mobile,
      agentType: agentRow.agent_type,
      agency: agentRow.agency,
      city: agentRow.city,
      experience: agentRow.experience,
      locations: agentRow.locations,
      specializations: agentRow.specializations,
      reraId: agentRow.rera_id,
    },
    assignedProperties,
    requests,
  };
}

export async function updateAuthenticatedAgentRequestStatus(
  requestId: string,
  nextStatus: CallRequestStatus,
): Promise<{ id: string; status: CallRequestStatus }> {
  const session = await getSessionUser();
  if (session?.role !== 'agent') {
    throw new PartnerError(403, 'Sign in with an approved agent account.');
  }

  if (!callRequestStatuses.includes(nextStatus)) {
    throw new PartnerError(400, 'Select a valid request status.');
  }

  await ensureRequestsSchema();

  // Verify active approved agent session
  const activeAgent = await db().query(
    `select id from realhouz_partners.applications
     where id = $1 and status = 'APPROVED' and not demo and approved_at = $2::timestamptz`,
    [session.id, session.agentApproval],
  );
  if (!activeAgent.rowCount) {
    throw new PartnerError(403, 'Agent access is inactive. Please sign in again.');
  }

  const updated = await db().query<{ id: string; status: CallRequestStatus }>(
    `update realhouz_partners.requests
     set status = $3, updated_at = now()
     where id = $1 and agent_id = $2
     returning id, status`,
    [requestId, session.id, nextStatus],
  );

  if (!updated.rowCount) {
    throw new PartnerError(404, 'Enquiry not found or not assigned to your agent account.');
  }

  // Mirror status update in local JSON cache if present
  const local = readLocalCallRequests();
  const idx = local.findIndex((r) => r.id === requestId && r.agentId === session.id);
  if (idx !== -1) {
    local[idx] = { ...local[idx], status: nextStatus, updatedAt: new Date().toISOString() };
    writeLocalCallRequests(local);
  }

  return updated.rows[0];
}
