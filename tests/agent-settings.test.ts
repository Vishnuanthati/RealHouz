import { beforeEach, expect, it, vi } from 'vitest';

const { query, getSessionUser } = vi.hoisted(() => ({ query: vi.fn(), getSessionUser: vi.fn() }));
vi.mock('@/lib/auth-server', async importOriginal => ({ ...await importOriginal<object>(), getSessionUser }));
vi.mock('@/lib/agents/db', async importOriginal => ({ ...await importOriginal<object>(), db: () => ({ query }) }));
import { GET, PATCH } from '@/app/api/agents/settings/route';

const form = { revision: 2, city: 'Hyderabad', locations: 'Kokapet, Narsingi', languages: 'Telugu, English',
  mobile: '9876543210', biography: 'Villa specialist', experience: 5, specializations: ['Villas'] };
const save = (body: unknown) => PATCH(new Request('http://localhost/api/agents/settings', {method:'PATCH',body:JSON.stringify(body)}));
beforeEach(() => { vi.resetAllMocks(); getSessionUser.mockResolvedValue({role:'agent',id:'owner',agentApproval:'approval'}); });
it('loads settings only for the active session owner', async () => {
  query.mockResolvedValue({rowCount:1,rows:[form]});
  expect((await GET()).status).toBe(200);
  expect(query.mock.calls[0][1]).toEqual(['owner','approval']);
  getSessionUser.mockResolvedValue(null);
  expect((await GET()).status).toBe(403);
  expect((await save(form)).status).toBe(403);
  expect(query).toHaveBeenCalledTimes(1);
});
it('validates fields and prevents changes to verification or another account', async () => {
  for (const extra of [{status:'APPROVED'}, {id:'another'}, {locations:' , '}, {specializations:[]}]) {
    expect((await save({...form,...extra})).status).toBe(400);
  }
  expect(query).not.toHaveBeenCalled();
});
it('saves normalized settings with a revision check and reports stale edits', async () => {
  query.mockResolvedValueOnce({rowCount:1,rows:[{revision:3}]}).mockResolvedValueOnce({rowCount:0});
  expect((await save(form)).status).toBe(200);
  expect(query.mock.calls[0][1]).toEqual(['owner','approval','Hyderabad',['Kokapet','Narsingi'],['Telugu','English'],form.mobile,form.biography,5,['Villas'],2]);
  expect((await save(form)).status).toBe(409);
});
