import { getSessionUser } from '@/lib/auth-server';
import { db, endpoint, PartnerError } from '@/lib/agents/db';
import { profileSettingsSchema } from '@/lib/agents/shared';

const columns = 'revision,city,locations,languages,mobile,biography,experience,specializations';
const ownActiveAccount = "id=$1 and approved_at=$2::timestamptz and status='APPROVED' and not demo";

async function identity() {
  const user = await getSessionUser();
  if (user?.role !== 'agent') throw new PartnerError(403, 'Sign in as an approved agent.');
  return [user.id, user.agentApproval];
}

export function GET() {
  return endpoint(async () => {
    const result = await db().query(
      'select ' + columns + ' from realhouz_partners.applications where ' + ownActiveAccount,
      await identity()
    );
    if (!result.rowCount) throw new PartnerError(403, 'Your agent account is inactive.');
    return Response.json(result.rows[0], {headers: {'Cache-Control': 'private, no-store'}});
  });
}

export function PATCH(req: Request) {
  return endpoint(async () => {
    const account = await identity();
    const p = profileSettingsSchema.parse(await req.json());
    const result = await db().query(
      'update realhouz_partners.applications set city=$3,locations=$4,languages=$5,mobile=$6,biography=$7,experience=$8,specializations=$9,revision=revision+1 where '
        + ownActiveAccount + ' and revision=$10 returning revision',
      [...account,p.city,p.locations,p.languages,p.mobile,p.biography,p.experience,p.specializations,p.revision]
    );
    if (!result.rowCount) throw new PartnerError(409, 'Your profile or account status changed. Reopen the editor to load the latest details.');
    return Response.json(result.rows[0]);
  });
}
