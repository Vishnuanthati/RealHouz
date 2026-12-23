'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  LifeBuoy,
  Loader2,
  MessageSquare,
  Paperclip,
  Send,
  X,
} from 'lucide-react';
import {
  PROFESSIONAL_SUPPORT_CATEGORIES,
  type SupportTicketRecord,
} from '@/lib/admin-types';

const RELATED_MODULES = [
  'Dashboard',
  'My Profile',
  'My Services & Specializations',
  'Service Locations',
  'Pricing & Availability',
  'Quotation Requests',
  'Architectural & Engineering Services',
  'Consultation Requests',
  'Notifications',
  'Account Settings',
  'Registration / Verification',
  'Other',
];

export default function ProfessionalSupportCenter({
  tell,
  onTicketSubmitted,
}: {
  tell: (msg: string) => void;
  onTicketSubmitted?: () => void;
}) {
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<string>(PROFESSIONAL_SUPPORT_CATEGORIES[0]);
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('Medium');
  const [relatedModule, setRelatedModule] = useState('Dashboard');
  const [description, setDescription] = useState('');
  const [additionalComments, setAdditionalComments] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [submittedTicket, setSubmittedTicket] = useState<SupportTicketRecord | null>(null);

  // Active ticket detail modal
  const [activeTicket, setActiveTicket] = useState<SupportTicketRecord | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/professionals/support', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setTickets(data.tickets || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (subject.trim().length < 3) {
      tell('Please enter a ticket subject (at least 3 characters).');
      return;
    }
    if (description.trim().length < 10) {
      tell('Please describe the issue in at least 10 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('subject', subject.trim());
      form.append('category', category);
      form.append('priority', priority);
      form.append('relatedModule', relatedModule);
      form.append('description', description.trim());
      if (additionalComments.trim()) {
        form.append('additionalComments', additionalComments.trim());
      }
      for (const f of files.slice(0, 3)) {
        form.append('attachments', f);
      }

      const res = await fetch('/api/professionals/support', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        tell(data.error || 'Unable to submit support ticket.');
        return;
      }

      setSubmittedTicket(data.ticket);
      setSubject('');
      setDescription('');
      setAdditionalComments('');
      setFiles([]);
      tell(`Support ticket ${data.ticket.id} submitted to RealHouz Admin Support.`);
      await loadTickets();
      onTicketSubmitted?.();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch('/api/professionals/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: activeTicket.id,
          message: replyText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        tell(data.error || 'Unable to send reply.');
        return;
      }
      setActiveTicket(data.ticket);
      setReplyText('');
      tell('Reply sent to administrator.');
      await loadTickets();
    } finally {
      setSendingReply(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DEC8] pb-4">
        <div>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
            <LifeBuoy size={13} /> Professional Support Center
          </span>
          <h2 className="mt-1 text-xl font-bold text-[#1C1710]">
            Report Technical Issues &amp; Track Support Tickets
          </h2>
          <p className="text-xs text-[#6B5E48]">
            Submit issues directly to the RealHouz administration team and track responses in real time.
          </p>
        </div>
      </div>

      {submittedTicket && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-700" />
            <div>
              <strong>Support Ticket Submitted ({submittedTicket.id})</strong>
              <p className="mt-0.5">
                &ldquo;{submittedTicket.subject}&rdquo; has been logged under{' '}
                <strong>{submittedTicket.category}</strong> with{' '}
                <strong>{submittedTicket.priority}</strong> priority.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubmittedTicket(null)}
            className="rounded-lg px-2 py-1 font-semibold hover:bg-emerald-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* A. Submit a Support Ticket */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-[#FBF8F1] p-5 text-xs"
      >
        <h3 className="text-sm font-bold text-[#1C1710]">Submit a Support Ticket</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1 sm:col-span-2">
            <span className="font-semibold text-[#1C1710]">Ticket Subject *</span>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of the issue..."
              className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-xs focus:border-[#926C15] focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-[#1C1710]">Issue Category *</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-xs focus:border-[#926C15] focus:outline-none"
            >
              {PROFESSIONAL_SUPPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-[#1C1710]">Issue Priority *</span>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as typeof priority)}
              className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-xs focus:border-[#926C15] focus:outline-none"
            >
              {(['Low', 'Medium', 'High', 'Critical'] as const).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 sm:col-span-2">
            <span className="font-semibold text-[#1C1710]">Related Page or Module</span>
            <select
              value={relatedModule}
              onChange={(e) => setRelatedModule(e.target.value)}
              className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-xs focus:border-[#926C15] focus:outline-none"
            >
              {RELATED_MODULES.map((mod) => (
                <option key={mod} value={mod}>
                  {mod}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 sm:col-span-2">
            <span className="font-semibold text-[#1C1710]">Issue Description *</span>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, steps to reproduce, and any error messages..."
              className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-xs focus:border-[#926C15] focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-[#1C1710]">
              Screenshot / Attachment Upload (PNG, JPG, WEBP, PDF · Max 3 files, 5 MB each)
            </span>
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,application/pdf"
              onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 3))}
              className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-xs"
            />
            {files.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1.5">
                {files.map((f) => (
                  <span
                    key={f.name}
                    className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] border border-[#E6DEC8]"
                  >
                    <Paperclip size={11} /> {f.name}
                  </span>
                ))}
              </div>
            )}
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-[#1C1710]">Additional Comments (Optional)</span>
            <textarea
              rows={2}
              value={additionalComments}
              onChange={(e) => setAdditionalComments(e.target.value)}
              placeholder="Any extra context or preferred contact timing..."
              className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs focus:border-[#926C15] focus:outline-none"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#926C15] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#76550F] disabled:opacity-60"
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            Submit Ticket
          </button>
        </div>
      </form>

      {/* C. My Support Tickets */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-[#1C1710]">
          My Support Tickets ({tickets.length})
        </h3>
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-[#6B5E48]">
            <Loader2 size={14} className="animate-spin" /> Loading your tickets…
          </div>
        ) : tickets.length === 0 ? (
          <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-6 text-center text-xs text-[#6B5E48]">
            You have not submitted any support tickets yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6DEC8] bg-[#FBF8F1] text-[11px] uppercase text-[#6B5E48]">
                <tr>
                  <th className="px-3.5 py-2.5">Ticket ID</th>
                  <th className="px-3.5 py-2.5">Subject &amp; Category</th>
                  <th className="px-3.5 py-2.5">Priority</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5">Latest Admin Response</th>
                  <th className="px-3.5 py-2.5">Updated</th>
                  <th className="px-3.5 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE0]">
                {tickets.map((t) => {
                  const lastAdminMsg = [...t.conversation]
                    .reverse()
                    .find((m) => m.senderRole === 'admin');
                  return (
                    <tr key={t.id} className="hover:bg-[#FBF8F1]/60">
                      <td className="px-3.5 py-3 font-mono font-bold text-[#926C15]">
                        {t.id}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-bold text-[#1C1710]">{t.subject}</div>
                        <div className="text-[11px] text-[#6B5E48]">
                          {t.category}
                          {t.relatedModule ? ` · ${t.relatedModule}` : ''}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            t.priority === 'Critical' || t.priority === 'High'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-[#F5EFE0] text-[#926C15]'
                          }`}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            t.status === 'Resolved' || t.status === 'Closed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : t.status === 'Waiting for Professional'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-[#F5EFE0] text-[#926C15]'
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="max-w-xs px-3.5 py-3 text-[11px] text-[#4F4535]">
                        {lastAdminMsg ? (
                          <span className="line-clamp-2">{lastAdminMsg.message}</span>
                        ) : (
                          <span className="text-[#6B5E48]">Awaiting review</span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-[11px] text-[#6B5E48]">
                        <div>{new Date(t.updatedAt).toLocaleDateString()}</div>
                        <div>Submitted: {new Date(t.createdAt).toLocaleDateString()}</div>
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTicket(t);
                            setReplyText('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 font-semibold text-[#1C1710] hover:border-[#926C15]"
                        >
                          <MessageSquare size={12} /> View Thread
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Ticket Conversation Modal */}
      {activeTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E6DEC8] bg-[#FBF8F1] px-5 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-mono font-bold text-[#926C15]">{activeTicket.id}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 font-semibold border border-[#E6DEC8]">
                    {activeTicket.status}
                  </span>
                  <span className="text-[#6B5E48]">{activeTicket.category}</span>
                </div>
                <h3 className="mt-1 text-base font-bold text-[#1C1710]">{activeTicket.subject}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTicket(null)}
                className="rounded-lg p-1 text-[#6B5E48] hover:bg-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
              {activeTicket.attachmentRefs && activeTicket.attachmentRefs.length > 0 && (
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3">
                  <strong className="text-[#1C1710]">Attachments:</strong>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {activeTicket.attachmentRefs.map((att) => (
                      <a
                        key={att.id}
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 font-semibold text-[#926C15] hover:underline"
                      >
                        <Paperclip size={12} /> {att.name}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                {activeTicket.conversation.map((msg) => {
                  const isAdmin = msg.senderRole === 'admin';
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-xl border p-3.5 ${
                        isAdmin
                          ? 'border-[#926C15]/40 bg-[#FBF7EC]'
                          : 'border-[#E6DEC8] bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-[#1C1710]">
                          {msg.senderName}{' '}
                          <span className="ml-1 rounded bg-[#F5EFE0] px-1.5 py-0.5 text-[10px] font-bold text-[#926C15]">
                            {isAdmin ? 'Admin Support' : 'You'}
                          </span>
                        </strong>
                        <span className="text-[11px] text-[#6B5E48]">
                          {new Date(msg.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-[#4F4535]">{msg.message}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleSendReply}
              className="border-t border-[#E6DEC8] bg-[#FBF8F1] p-4 text-xs"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply to RealHouz Admin Support..."
                  className="flex-1 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs focus:border-[#926C15] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 font-semibold text-white hover:bg-[#76550F] disabled:opacity-50"
                >
                  {sendingReply ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                  Reply
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
