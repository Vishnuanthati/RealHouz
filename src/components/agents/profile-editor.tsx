'use client';

import { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { Field, PartnerDialog, jsonRequest } from './dialog';
import { specialties, type ProfileSettings } from '@/lib/agents/shared';

function EditDialog({close, saved}: {close: () => void; saved: () => void}) {
  const [profile, setProfile] = useState<ProfileSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    jsonRequest<ProfileSettings>('/api/agents/settings', {signal: controller.signal})
      .then(setProfile).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, []);
  return <PartnerDialog title="Edit agent profile" onClose={close}>
    {error && <p role="alert" className="rh-error">{error}</p>}
    {!profile ? !error && <p role="status">Loading profile…</p> : <form className="rh-form" onSubmit={async e => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      setBusy(true); setError('');
      try {
        await jsonRequest('/api/agents/settings', {
          method:'PATCH', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({...Object.fromEntries(form),revision:profile.revision,
            experience:Number(form.get('experience')),specializations:form.getAll('specializations')})
        });
        saved();
      } catch (err) { setError((err as Error).message); }
      finally { setBusy(false); }
    }}>
      <div className="rh-grid">
        <Field label="City" name="city" maxLength={160} defaultValue={profile.city}/>
        <Field label="Mobile number" name="mobile" type="tel" defaultValue={profile.mobile}/>
        <Field label="Service locations (comma-separated)" name="locations" maxLength={600} defaultValue={profile.locations.join(', ')}/>
        <Field label="Languages (comma-separated)" name="languages" maxLength={600} defaultValue={profile.languages.join(', ')}/>
        <Field label="Years of experience" type="number" name="experience" min={0} max={80} defaultValue={profile.experience}/>
      </div>
      <label className="rh-field">Professional biography<textarea name="biography" maxLength={2500} defaultValue={profile.biography}/></label>
      <fieldset><legend>Property specializations</legend><div className="rh-chips">
        {specialties.map(s => <label key={s}><input name="specializations" type="checkbox" value={s} defaultChecked={profile.specializations.includes(s)}/>{s}</label>)}
      </div></fieldset>
      <button className="rh-primary" disabled={busy}>{busy?'Saving…':'Save changes'}</button>
    </form>}
  </PartnerDialog>;
}

export default function ProfileEditor() {
  const [open,setOpen] = useState(false);
  const [message,setMessage] = useState('');
  return <section className="rh-panel mb-6" aria-label="Profile settings">
    <button className="rh-secondary" onClick={() => { setMessage(''); setOpen(true); }}><Settings size={16}/> Edit profile</button>
    {message && <p role="status">{message}</p>}
    {open && <EditDialog close={() => setOpen(false)} saved={() => {setOpen(false);setMessage('Your profile has been updated.');}}/>}
  </section>;
}
