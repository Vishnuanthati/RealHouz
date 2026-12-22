'use client';

import { useState } from 'react';
import { CheckCircle2, FileCheck2, MapPin, Upload, UserCheck } from 'lucide-react';

type DocFieldKey = 'aadhaar' | 'pan' | 'buildingPermit' | 'encumbrance';

const DOC_INPUTS: { key: DocFieldKey; code: string; label: string; hint: string }[] = [
  {
    key: 'aadhaar',
    code: '6.1',
    label: 'Aadhaar Card',
    hint: 'PDF, PNG or JPG (max 10 MB)',
  },
  {
    key: 'pan',
    code: '6.2',
    label: 'PAN Card',
    hint: 'PDF, PNG or JPG (max 10 MB)',
  },
  {
    key: 'buildingPermit',
    code: '6.3',
    label: 'Building Permit Document',
    hint: 'PDF, PNG or JPG (max 10 MB)',
  },
  {
    key: 'encumbrance',
    code: '6.4',
    label: 'Statement of Encumbrance on Property',
    hint: 'PDF, PNG or JPG (max 10 MB)',
  },
];

const ALLOWED_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg']);
const MAX_BYTES = 10 * 1024 * 1024;

export default function SellerRegistrationCard({
  onSignIn,
  tell,
}: {
  onSignIn: () => void;
  tell: (msg: string) => void;
}) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [location, setLocation] = useState('');
  const [docs, setDocs] = useState<Partial<Record<DocFieldKey, File>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');

  function handleFileChange(key: DocFieldKey, file: File | undefined) {
    setError('');
    if (!file) {
      setDocs((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }
    if (!ALLOWED_TYPES.has(file.type) || file.size > MAX_BYTES) {
      setError('Each document must be a PDF, PNG, or JPG file under 10 MB.');
      return;
    }
    setDocs((prev) => ({ ...prev, [key]: file }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmittedMsg('');

    if (!name.trim() || !username.trim() || !phone.trim() || !email.trim() || !password || !confirmPassword || !location.trim()) {
      setError('Please fill in all mandatory registration fields.');
      return;
    }

    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      setError('Enter a valid phone number linked to your Aadhaar card (10–15 digits).');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Password and Re-enter Password do not match.');
      return;
    }

    for (const d of DOC_INPUTS) {
      if (!docs[d.key]) {
        setError(`Please upload your ${d.label}.`);
        return;
      }
    }

    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('username', username.trim());
      formData.append('phone', phone.trim());
      formData.append('email', email.trim());
      formData.append('password', password);
      formData.append('confirmPassword', confirmPassword);
      formData.append('location', location.trim());
      for (const d of DOC_INPUTS) {
        formData.append(d.key, docs[d.key]!);
      }

      const res = await fetch('/api/seller/register', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Registration failed.');
      }

      const confirmation =
        json.message ||
        'Your registration request has been submitted successfully. Please wait for admin approval. You will receive an email once your request has been reviewed.';
      setSubmittedMsg(confirmation);
      tell('Seller registration submitted for admin verification.');

      setName('');
      setUsername('');
      setPhone('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setLocation('');
      setDocs({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration submission failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="application-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DEC8] pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
            Seller Verification &amp; Onboarding
          </span>
          <h2 className="mt-1 !mb-0 text-2xl font-semibold text-[#1C1710]">
            Seller Registration Form
          </h2>
        </div>
        <button
          type="button"
          onClick={onSignIn}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#926C15] transition hover:border-[#DBB42C] hover:text-[#1C1710]"
        >
          <UserCheck size={14} />
          Approved? Sign In
        </button>
      </div>

      {submittedMsg ? (
        <div
          role="status"
          className="mt-5 rounded-2xl border border-[#926C15]/35 bg-[#FFFFFF] p-5 text-[#1C1710]"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-[#926C15]" />
            <div>
              <h3 className="text-base font-semibold text-[#1C1710]">
                Registration Submitted
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4F4535]">
                {submittedMsg}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setSubmittedMsg('')}
                  className="rounded-lg border border-[#E6DEC8] bg-white px-4 py-2 text-xs font-semibold text-[#1C1710] transition hover:border-[#926C15]"
                >
                  Submit Another Request
                </button>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="rounded-lg bg-[#926C15] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#DBB42C]"
                >
                  Go to Sign In
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#1C1710]">
              1. Name <span className="text-[#DBB42C]">*</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter full name as mentioned on the Aadhaar card"
                maxLength={120}
                className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710] focus:border-[#926C15] focus:outline-none"
              />
            </label>

            <label className="block text-xs font-semibold text-[#1C1710]">
              Username <span className="text-[#DBB42C]">*</span>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Choose a unique username"
                maxLength={60}
                className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710] focus:border-[#926C15] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#1C1710]">
              2. Phone Number <span className="text-[#DBB42C]">*</span>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Aadhaar-linked phone number"
                maxLength={20}
                className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710] focus:border-[#926C15] focus:outline-none"
              />
            </label>

            <label className="block text-xs font-semibold text-[#1C1710]">
              3. Email <span className="text-[#DBB42C]">*</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seller@example.com"
                maxLength={180}
                className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710] focus:border-[#926C15] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#1C1710]">
              4. Password <span className="text-[#DBB42C]">*</span>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
                className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710] focus:border-[#926C15] focus:outline-none"
              />
            </label>

            <label className="block text-xs font-semibold text-[#1C1710]">
              5. Re-enter Password <span className="text-[#DBB42C]">*</span>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
                autoComplete="new-password"
                className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710] focus:border-[#926C15] focus:outline-none"
              />
            </label>
          </div>

          <fieldset className="rounded-2xl border border-[#E6DEC8] bg-[#FFFFFF]/65 p-4">
            <legend className="px-2 text-xs font-semibold text-[#1C1710]">
              6. Required Verification Documents <span className="text-[#DBB42C]">*</span>
            </legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {DOC_INPUTS.map((doc) => {
                const file = docs[doc.key];
                return (
                  <label
                    key={doc.key}
                    className={`flex cursor-pointer flex-col justify-between rounded-xl border p-3 transition ${
                      file
                        ? 'border-[#926C15] bg-white'
                        : 'border-dashed border-[#E6DEC8] bg-white/80 hover:border-[#926C15]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="block text-[11px] font-bold text-[#926C15]">
                          {doc.code}
                        </span>
                        <span className="mt-0.5 block text-xs font-semibold text-[#1C1710]">
                          {doc.label}
                        </span>
                      </div>
                      {file ? (
                        <FileCheck2 size={16} className="shrink-0 text-[#926C15]" />
                      ) : (
                        <Upload size={15} className="shrink-0 text-[#6B5E48]" />
                      )}
                    </div>
                    <span className="mt-2 truncate text-[11px] text-[#6B5E48]">
                      {file ? `${file.name} (${Math.ceil(file.size / 1024)} KB)` : doc.hint}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,image/png,image/jpeg"
                      onChange={(e) => handleFileChange(doc.key, e.target.files?.[0])}
                      className="sr-only"
                    />
                  </label>
                );
              })}
            </div>
          </fieldset>

          <label className="block text-xs font-semibold text-[#1C1710]">
            7. Location <span className="text-[#DBB42C]">*</span>
            <div className="relative mt-1.5">
              <MapPin
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#926C15]"
              />
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Enter property location (locality, district, city)"
                maxLength={300}
                className="w-full rounded-xl border border-[#E6DEC8] bg-white py-2.5 pl-10 pr-3.5 text-sm font-normal text-[#1C1710] focus:border-[#926C15] focus:outline-none"
              />
            </div>
          </label>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="button primary full !rounded-xl !py-3 text-sm font-semibold"
          >
            {busy ? 'Submitting Registration…' : 'Register'}
          </button>

          <p className="field-help !mt-2">
            Your registration starts with <strong>Pending</strong> status. Sign in is enabled once an administrator verifies your documents and approves your request.
          </p>
        </form>
      )}
    </div>
  );
}
