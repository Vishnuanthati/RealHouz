import { z } from 'zod';
import { buildBrandedRealHouzHtml, sendTransactionalEmail } from '@/lib/mailer';
import { db, PartnerError, transaction } from './db';
import { loadDiscoverCatalog } from '@/lib/discover-server';

export async function adminApplications() {
  return (
    await db()
      .query(`select a.*,a.expiry::text,exists(select 1 from realhouz_partners.files where agent_id=a.id and kind='photo') as has_photo,
    (select filename from realhouz_partners.files where agent_id=a.id and kind='certificate') certificate_name,
    array(select property_id from realhouz_partners.property_links where agent_id=a.id) property_ids,
    coalesce((select json_agg(r order by r.id desc) from realhouz_partners.reviews r where r.agent_id=a.id),'[]') reviews,
    coalesce((select json_agg(json_build_object('id',n.id,'subject',n.subject,'status',n.status) order by n.attempted_at desc)
      from realhouz_partners.notifications n where n.agent_id=a.id),'[]') notifications
    from realhouz_partners.applications a where not demo order by created_at desc`)
  ).rows;
}
const reviewInput = z.object({
  id: z.uuid(),
  revision: z.number().int().positive(),
  action: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED', 'Note', 'Listings']),
  reason: z.string().trim().max(1500).default(''),
  notes: z.string().trim().max(2000).default(''),
  propertyIds: z.array(z.string().min(1).max(160)).max(200).default([]),
});
function decisionEmail(name: string, approved: boolean, reason: string, origin: string) {
  const subject = approved
    ? 'Your RealHouz Partner Application Has Been Approved!'
    : 'Update on Your RealHouz Partner Application';
  const paragraphs = approved
    ? [
        'Congratulations! Your application to become a RealHouz real estate partner has been successfully approved.',
        'You can now sign in to RealHouz using your registered email address and password to access your agent account.',
        'Welcome to the RealHouz partner network!',
      ]
    : [
        'Thank you for your interest in becoming a RealHouz partner.',
        'After reviewing your submitted information, we are unable to approve your application at this time.',
        'Reason: ' + reason,
        'Please review your details and submit the necessary corrections. Use your original email and password in the partner form.',
      ];
  paragraphs.unshift('Dear ' + name + ',');
  paragraphs.push('Regards,', 'Team RealHouz');
  const url = origin + (approved ? '/?signin=1&role=agent' : '/?partner=1');
  return {
    subject,
    text: paragraphs.join('\n\n') + '\n' + url,
    html: buildBrandedRealHouzHtml({
      title: subject,
      paragraphs,
      ctaLabel: approved ? 'Sign In to RealHouz' : 'Correct application',
      ctaUrl: url,
    }),
  };
}
export async function deliverNotification(id: string, agentId: string) {
  const claimed = (
    await db().query(
      `update realhouz_partners.notifications set status='sending',attempted_at=now()
    where id=$1 and agent_id=$2 and (status in ('queued','failed','unconfigured') or (status='sending' and attempted_at < now()-interval '15 minutes'))
    returning recipient,subject,body,html`,
      [id, agentId],
    )
  ).rows[0];
  if (!claimed)
    throw new PartnerError(409, 'This email has already been sent or is being processed.');
  const result = await sendTransactionalEmail({
    to: claimed.recipient,
    subject: claimed.subject,
    text: claimed.body,
    html: claimed.html,
  });
  await db().query(
    'update realhouz_partners.notifications set status=$2,provider=$3,provider_id=$4 where id=$1',
    [id, result.status, result.provider, result.messageId],
  );
  return result.status;
}
export async function reviewApplication(payload: unknown, actor: string, origin: string) {
  const v = reviewInput.parse(payload);
  if (v.action === 'REJECTED' && !v.reason)
    throw new PartnerError(400, 'Enter a rejection reason.');
  if (v.action === 'Note' && !v.notes) throw new PartnerError(400, 'Enter a verification note.');
  if (v.action === 'Listings') {
    const { items } = await loadDiscoverCatalog();
    if (!v.propertyIds.every((id) => items.some((p) => p.id === id && p.status !== 'Sold')))
      throw new PartnerError(400, 'Choose available, published property IDs.');
  }
  const mailId = await transaction(async (client) => {
    const a = (
      await client.query(
        'select *,expiry::text from realhouz_partners.applications where id=$1 and not demo for update',
        [v.id],
      )
    ).rows[0];
    if (!a) throw new PartnerError(404, 'Application unavailable.');
    if (a.revision !== v.revision)
      throw new PartnerError(409, 'This application has changed. Refresh before reviewing.');
    const allowed =
      v.action === 'Note' ||
      (v.action === 'Listings' && a.status === 'APPROVED') ||
      (a.status === 'PENDING' && ['APPROVED', 'REJECTED'].includes(v.action)) ||
      (a.status === 'APPROVED' && v.action === 'SUSPENDED') ||
      (a.status === 'SUSPENDED' && v.action === 'APPROVED');
    if (!allowed) throw new PartnerError(409, 'This action is unavailable for the current status.');
    if (
      v.action === 'APPROVED' &&
      a.expiry &&
      a.expiry < new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
    )
      throw new PartnerError(400, 'The submitted RERA certificate has expired.');
    const review = (
      await client.query(
        'insert into realhouz_partners.reviews(agent_id,actor,action,notes,reason) values($1,$2,$3,$4,$5) returning id',
        [v.id, actor, v.action, v.notes, v.reason],
      )
    ).rows[0];
    const status = ['Note', 'Listings'].includes(v.action) ? a.status : v.action;
    await client.query(
      `update realhouz_partners.applications set status=$2,revision=revision+1,
      approved_at=case when $3 then now() else approved_at end,approved_by=case when $3 then $4 else approved_by end where id=$1`,
      [v.id, status, v.action === 'APPROVED', actor],
    );
    if (v.action === 'Listings') {
      await client.query('delete from realhouz_partners.property_links where agent_id=$1', [v.id]);
      if (v.propertyIds.length > 0) {
        await client.query(
          'delete from realhouz_partners.property_links where property_id = any($1::text[])',
          [v.propertyIds],
        );
        await client.query(
          'insert into realhouz_partners.property_links select $1,unnest($2::text[]) on conflict do nothing',
          [v.id, v.propertyIds],
        );
      }
    }
    if (v.action !== 'APPROVED' && v.action !== 'REJECTED') return null;
    const mail = decisionEmail(a.name, v.action === 'APPROVED', v.reason, origin);
    return (
      await client.query(
        `insert into realhouz_partners.notifications(agent_id,review_id,recipient,subject,body,html)
      values($1,$2,$3,$4,$5,$6) returning id`,
        [v.id, review.id, a.email, mail.subject, mail.text, mail.html],
      )
    ).rows[0].id as string;
  });
  return { saved: true, emailStatus: mailId ? await deliverNotification(mailId, v.id) : undefined };
}
