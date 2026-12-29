'use client';
import { useCallback, useEffect, useState } from 'react';
import type { AdminAgent } from '@/lib/agents/shared';
import { AgentAvatar } from './directory';
import { PartnerDialog, jsonRequest } from './dialog';

const tabs = {
  All: 'All Applications',
  PENDING: 'Pending Applications',
  APPROVED: 'Approved Agents',
  REJECTED: 'Rejected Applications',
  SUSPENDED: 'Suspended Agents',
};
export default function AgentManagement() {
  const [rows, setRows] = useState<AdminAgent[]>([]),
    [filter, setFilter] = useState('All'),
    [id, setId] = useState('');
  const [notes, setNotes] = useState(''),
    [reason, setReason] = useState(''),
    [ids, setIds] = useState(''),
    [preview, setPreview] = useState(false);
  const [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await jsonRequest('/api/admin/agents'));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const agent = rows.find((a) => a.id === id);
  const filtered = rows.filter((a) => filter === 'All' || a.status === filter);
  async function act(action: string, notification?: string) {
    if (!agent) return;
    if (
      action === 'APPROVED' &&
      !window.confirm(
        'Confirm that you reviewed the RERA certificate and professional details. Approve ' +
          agent.name +
          ' and activate agent access?',
      )
    )
      return;
    setMessage('');
    setError('');
    setBusy(true);
    try {
      const result = await jsonRequest<{ emailStatus?: string }>('/api/admin/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          revision: agent.revision,
          action,
          notes,
          reason,
          notification,
          propertyIds: ids
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean),
        }),
      });
      setMessage(
        'Saved.' + (result.emailStatus ? ' Email delivery: ' + result.emailStatus + '.' : ''),
      );
      setNotes('');
      setReason('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      await load();
      setBusy(false);
    }
  }
  const status = (
    <>
      {error && (
        <p role="alert" className="rh-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rh-muted">
          {message}
        </p>
      )}
    </>
  );
  return (
    <section className="rh-management">
      <h1>Agent Management</h1>
      <div className="rh-tabs">
        {Object.entries(tabs).map(([key, label]) => (
          <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>
      {!agent && status}
      {loading ? (
        <p role="status">Loading applications…</p>
      ) : (
        <div className="rh-table-wrap">
          <table>
            <thead>
              <tr>
                {['Agent', 'Email', 'Mobile', 'Agency', 'RERA ID', 'Applied', 'Status', ''].map(
                  (h) => (
                    <th key={h}>{h}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <td>
                    <div className="rh-identity">
                      <AgentAvatar agent={a} admin />
                      {a.name}
                    </div>
                  </td>
                  <td>{a.email}</td>
                  <td>{a.mobile}</td>
                  <td>{a.agency || 'Individual'}</td>
                  <td>{a.rera_id}</td>
                  <td>{new Date(a.created_at).toLocaleDateString()}</td>
                  <td>{a.status}</td>
                  <td>
                    <button
                      className="rh-link"
                      onClick={() => {
                        setId(a.id);
                        setIds(a.property_ids.join(', '));
                        setPreview(false);
                        setNotes('');
                        setReason('');
                        setMessage('');
                        setError('');
                      }}
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && <p className="rh-panel">No applications in this view.</p>}
        </div>
      )}
      {agent && (
        <PartnerDialog
          title={agent.name}
          subtitle={agent.status + ' · ' + agent.email}
          onClose={() => setId('')}
        >
          <div className="rh-form">
            <dl className="rh-details">
              {Object.entries({
                Mobile: agent.mobile,
                'Agent type': agent.agent_type,
                Agency: agent.agency,
                Experience: agent.experience + ' years',
                City: agent.city,
                'Operating locations': agent.locations.join(', '),
                Languages: agent.languages.join(', '),
                Specializations: agent.specializations.join(', '),
                Biography: agent.biography,
                'RERA registration': agent.rera_id,
                'Issuing authority': agent.authority,
                Expiry: agent.expiry,
                'Terms accepted': agent.terms_accepted_at,
                'Declaration confirmed': agent.declared_at,
                'Approved by': agent.approved_by,
                'Approved at': agent.approved_at,
              }).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || '—'}</dd>
                </div>
              ))}
            </dl>
            <section className="rh-verification">
              <h3>RERA certificate</h3>
              <p>{agent.certificate_name}</p>
              <div className="rh-actions">
                <button className="rh-secondary" onClick={() => setPreview(!preview)}>
                  {preview ? 'Close preview' : 'Preview certificate'}
                </button>
                <a
                  className="rh-link"
                  href={'/api/admin/agents/' + id + '/files/certificate?download=1'}
                >
                  Download certificate
                </a>
              </div>
              {preview && (
                <iframe
                  title="RERA certificate preview"
                  className="rh-preview"
                  src={'/api/admin/agents/' + id + '/files/certificate'}
                />
              )}
            </section>
            <label className="rh-field">
              Internal verification notes
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
            </label>
            {agent.status === 'PENDING' && (
              <label className="rh-field">
                Rejection reason
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={1500}
                />
              </label>
            )}
            <div className="rh-actions">
              <button
                disabled={busy || !notes.trim()}
                className="rh-secondary"
                onClick={() => void act('Note')}
              >
                Save note
              </button>
              {['PENDING', 'SUSPENDED'].includes(agent.status) && (
                <button disabled={busy} className="rh-primary" onClick={() => void act('APPROVED')}>
                  {agent.status === 'SUSPENDED' ? 'Reactivate' : 'Approve'}
                </button>
              )}
              {agent.status === 'PENDING' && (
                <button
                  disabled={busy || !reason.trim()}
                  className="rh-secondary"
                  onClick={() => void act('REJECTED')}
                >
                  Reject
                </button>
              )}
              {agent.status === 'APPROVED' && (
                <button
                  disabled={busy}
                  className="rh-secondary"
                  onClick={() => void act('SUSPENDED')}
                >
                  Suspend
                </button>
              )}
            </div>
            {agent.status === 'APPROVED' && (
              <div>
                <label className="rh-field">
                  Associated property IDs
                  <input
                    value={ids}
                    placeholder="Published property IDs, separated by commas"
                    onChange={(e) => setIds(e.target.value)}
                  />
                </label>
                <button disabled={busy} className="rh-link" onClick={() => void act('Listings')}>
                  Save listings
                </button>
              </div>
            )}
            {status}
            <section>
              <h3>Verification history</h3>
              {agent.reviews.map((r) => (
                <p key={r.id} className="rh-log">
                  {r.action} · {r.actor} · {new Date(r.created_at).toLocaleString()}
                  <br />
                  {[r.notes, r.reason].filter(Boolean).join(' · ')}
                </p>
              ))}
            </section>
            {!!agent.notifications.length && (
              <section>
                <h3>Email delivery</h3>
                {agent.notifications.map((n) => (
                  <p key={n.id} className="rh-log">
                    {n.subject} · {n.status}{' '}
                    {n.status !== 'sent' && (
                      <button
                        disabled={busy}
                        className="rh-link"
                        onClick={() => void act('Retry email', n.id)}
                      >
                        Retry email
                      </button>
                    )}
                  </p>
                ))}
              </section>
            )}
          </div>
        </PartnerDialog>
      )}
    </section>
  );
}
