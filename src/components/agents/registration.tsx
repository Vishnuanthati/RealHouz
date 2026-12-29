'use client';
import { useState } from 'react';
import { BadgeCheck, CheckCircle2, Upload } from 'lucide-react';
import {
  applicationSchema,
  applicationFields,
  maxUpload,
  specialties,
  successMessage,
} from '@/lib/agents/shared';
import { Field, PartnerDialog, jsonRequest } from './dialog';

function UploadField({ certificate = false }: { certificate?: boolean }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const id = certificate ? 'certificate' : 'photo';
  return (
    <div className="rh-upload">
      <label className="rh-field" htmlFor={id}>
        <Upload size={16} />
        {certificate ? 'RERA certificate (required)' : 'Profile photograph (optional)'}
      </label>
      <input
        id={id}
        name={id}
        type="file"
        required={certificate}
        accept={certificate ? '.pdf,.jpeg,.jpg,.png' : '.jpg,.jpeg,.png'}
        onChange={(e) => {
          const file = e.target.files?.[0];
          const accepted = ['image/jpeg', 'image/png', ...(certificate ? ['application/pdf'] : [])];
          if (file && (file.size > maxUpload || !accepted.includes(file.type))) {
            e.target.value = '';
            setName('');
            setError('Choose an accepted file up to 5 MB.');
            return;
          }
          setName(file?.name || '');
          setError('');
        }}
      />
      <small>{certificate ? 'PDF, JPG or PNG' : 'JPG or PNG'} · Up to 5 MB</small>
      {name && (
        <div>
          {name}{' '}
          <button
            type="button"
            className="rh-link"
            onClick={() => {
              (document.getElementById(id) as HTMLInputElement).value = '';
              setName('');
            }}
          >
            Remove file
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export default function PartnerRegistration({ onClose }: { onClose: () => void }) {
  const [agency, setAgency] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false);
  return (
    <PartnerDialog
      title="Become a RealHouz Partner"
      subtitle={
        done
          ? undefined
          : 'Register as a professional real estate broker or agent to connect with potential property buyers.'
      }
      onClose={onClose}
    >
      {done ? (
        <div role="status" className="rh-success">
          <CheckCircle2 />
          {successMessage}
        </div>
      ) : (
        <form
          className="rh-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            setError('');
            const valid = applicationSchema.safeParse(applicationFields(data));
            if (!valid.success) {
              setError(valid.error.issues[0].message);
              return;
            }
            setBusy(true);
            try {
              await jsonRequest('/api/agents/applications', { method: 'POST', body: data });
              setDone(true);
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset>
            <legend>Personal information</legend>
            <div className="rh-grid">
              <Field
                name="name"
                label="Full name"
                autoComplete="name"
                placeholder="Name on your certificate"
              />
              <Field
                name="email"
                type="email"
                label="Email address"
                autoComplete="email"
                placeholder="you@example.com"
              />
              <Field
                name="mobile"
                type="tel"
                label="Mobile number"
                autoComplete="tel"
                placeholder="10-digit mobile number"
              />
              <UploadField />
              <Field
                name="password"
                type="password"
                label="Password"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                placeholder="8+ characters, Aa and a number or symbol"
              />
              <Field
                name="confirmPassword"
                type="password"
                label="Confirm password"
                autoComplete="new-password"
                placeholder="Enter your password again"
              />
            </div>
          </fieldset>
          <fieldset>
            <legend>Professional information</legend>
            <div className="rh-grid">
              <label className="rh-field">
                Agent type
                <select name="agent_type" onChange={(e) => setAgency(e.target.value === 'Agency')}>
                  <option>Individual Broker</option>
                  <option>Agency</option>
                </select>
              </label>
              <Field
                name="agency"
                label="Company or agency name"
                required={agency}
                placeholder={agency ? 'Registered agency name' : 'Optional'}
              />
              <Field
                name="experience"
                type="number"
                min={0}
                max={80}
                label="Years of experience"
                placeholder="0"
              />
              <Field name="city" label="City" placeholder="Hyderabad" />
              <Field
                name="locations"
                label="Operating locations"
                placeholder="Kokapet, Gachibowli"
              />
              <Field name="languages" label="Languages known" placeholder="Telugu, English" />
            </div>
            <label className="rh-field">
              Professional description
              <textarea
                name="biography"
                maxLength={2500}
                placeholder="Tell buyers about your practice"
              />
            </label>
            <fieldset>
              <legend className="rh-small">Property specialization</legend>
              <div className="rh-chips">
                {specialties.map((s) => (
                  <label key={s}>
                    <input type="checkbox" name="specializations" value={s} />
                    {s}
                  </label>
                ))}
              </div>
            </fieldset>
          </fieldset>
          <fieldset className="rh-verification">
            <legend>
              <BadgeCheck size={19} /> RERA verification
            </legend>
            <div className="rh-grid">
              <Field
                name="rera_id"
                label="RERA registration number / unique ID"
                placeholder="As printed on the certificate"
              />
              <Field name="authority" label="RERA issuing authority" defaultValue="Telangana" />
              <Field name="expiry" type="date" label="Registration expiry date" required={false} />
              <UploadField certificate />
            </div>
            <label className="rh-check">
              <input type="checkbox" name="declaration" required />I declare that the submitted
              information and documents are accurate.
            </label>
          </fieldset>
          <label className="rh-check">
            <input type="checkbox" name="terms" required />I accept the partner terms and conditions
            and consent to review of my application and publication of my professional profile upon
            approval.
          </label>
          {error && (
            <p role="alert" className="rh-error">
              {error}
            </p>
          )}
          <button disabled={busy} className="rh-primary">
            {busy ? 'Submitting…' : 'Submit Application'}
          </button>
        </form>
      )}
    </PartnerDialog>
  );
}
