import { getSessionUser } from '@/lib/auth-server';
import { loadDiscoverCatalog } from '@/lib/discover-server';
import { db, PartnerError, transaction } from './db';
import { ensurePersistentDefaultAgents } from './default-agents';
import { requestSchema, type PublicAgent } from './shared';

export async function publicAgents(id?: string): Promise<PublicAgent[]> {
  if (!process.env.DATABASE_URL) {
    const defaults = await ensurePersistentDefaultAgents();
    if (id) {
      return defaults.filter((a) => a.id === id);
    }
    return defaults;
  }

  const result = await db().query(
    `select a.id,name,agent_type,agency,experience,city,locations,languages,specializations,biography,demo,
    rera_id,authority,expiry::text,exists(select 1 from realhouz_partners.files where agent_id=a.id and kind='photo') has_photo,
    array(select property_id from realhouz_partners.property_links where agent_id=a.id) property_ids
    from realhouz_partners.applications a where status='APPROVED' and ($1::uuid is null or a.id=$1)
    order by demo,name,id`,
    [id || null],
  );
  const catalogue = result.rows.some((a) => a.property_ids.length)
    ? (await loadDiscoverCatalog()).items
    : [];
  return result.rows.map(
    ({ property_ids, ...profile }) =>
      ({
        ...profile,
        listings: catalogue
          .filter((p) => p.status !== 'Sold' && property_ids.includes(p.id))
          .map(({ id, name }) => ({ id, name })),
      }) as PublicAgent,
  );
}
export async function createCustomerRequest(agentId: string, input: unknown) {
  const data = requestSchema.parse(input);
  const appointment = data.kind === 'appointment' ? data : null;
  if (
    appointment &&
    Date.parse(appointment.preferred_date + 'T' + appointment.preferred_time + ':00+05:30') <=
      Date.now()
  )
    throw new PartnerError(400, 'Choose a future appointment time in India.');
  if (
    appointment?.property_id &&
    !(await publicAgents(agentId))[0]?.listings.some((p) => p.id === appointment.property_id)
  )
    throw new PartnerError(400, 'Select an active listing for this agent.');
  return transaction(async (client) => {
    const agent = (
      await client.query(
        "select id,demo from realhouz_partners.applications where id=$1 and status='APPROVED' for share",
        [agentId],
      )
    ).rows[0];
    if (!agent || agent.demo)
      throw new PartnerError(409, 'Requests are available for active real agents only.');
    if (
      appointment?.property_id &&
      !(
        await client.query(
          'select 1 from realhouz_partners.property_links where agent_id=$1 and property_id=$2',
          [agentId, appointment.property_id],
        )
      ).rowCount
    )
      throw new PartnerError(409, 'This listing is no longer associated with the agent.');
    const enquiry = data.kind === 'enquiry' ? data : null;
    const { rows } = await client.query(
      `insert into realhouz_partners.requests(agent_id,kind,name,email,mobile,requirements,message,preferred_date,preferred_time,purpose,property_id)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
      [
        agentId,
        data.kind,
        data.name,
        data.email,
        data.mobile,
        enquiry?.requirements,
        enquiry?.message,
        appointment?.preferred_date,
        appointment?.preferred_time,
        appointment?.purpose,
        appointment?.property_id || null,
      ],
    );
    return rows[0];
  });
}
export async function agentInbox() {
  const session = await getSessionUser();
  if (session?.role !== 'agent')
    throw new PartnerError(403, 'Sign in with an approved agent account.');
  const result = await db().query(
    `select a.name,coalesce((select json_agg(r order by r.created_at desc) from realhouz_partners.requests r where r.agent_id=a.id),'[]') requests
    from realhouz_partners.applications a where id=$1 and status='APPROVED' and not demo and approved_at=$2::timestamptz`,
    [session.id, session.agentApproval],
  );
  if (!result.rowCount)
    throw new PartnerError(403, 'Agent access is inactive. Please sign in again.');
  return result.rows[0];
}
