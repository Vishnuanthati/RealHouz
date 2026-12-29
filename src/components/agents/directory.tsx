'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Crown,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { requestSchema, specialties, type PublicAgent } from '@/lib/agents/shared';
import { Field, jsonRequest, PartnerDialog } from './dialog';

type Kind = 'enquiry' | 'appointment';
type TabKind = 'all' | 'verified' | 'agency' | 'individual';
type SortKind = 'featured' | 'experience' | 'listings' | 'name';
type DropdownKey = 'location' | 'specialization' | 'experience' | 'language' | null;

export function AgentAvatar({
  agent,
  admin = false,
}: {
  agent: Pick<PublicAgent, 'id' | 'name' | 'has_photo'>;
  admin?: boolean;
}) {
  return (
    <span className="rh-avatar">
      {agent.has_photo ? (
        <img
          alt={agent.name}
          src={
            admin ? `/api/admin/agents/${agent.id}/files/photo` : `/api/agents/${agent.id}/photo`
          }
        />
      ) : (
        agent.name
          .split(/\s+/)
          .slice(0, 2)
          .map((s) => s[0])
          .join('')
      )}
    </span>
  );
}

function CustomerRequest({
  agent,
  kind,
  close,
}: {
  agent: PublicAgent;
  kind: Kind;
  close: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false);
  return (
    <PartnerDialog
      title={kind === 'enquiry' ? 'Contact ' + agent.name : 'Book an appointment'}
      subtitle={kind === 'appointment' ? agent.name + ' · India Standard Time' : undefined}
      onClose={close}
    >
      {done ? (
        <p className="rh-success" role="status">
          {kind === 'appointment'
            ? 'Appointment requested. Your preferred time has been sent to the agent for confirmation.'
            : 'Your enquiry has been delivered to the agent.'}
        </p>
      ) : (
        <form
          className="rh-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setError('');
            const data = { ...Object.fromEntries(new FormData(e.currentTarget)), kind };
            const parsed = requestSchema.safeParse(data);
            if (!parsed.success) {
              setError(parsed.error.issues[0].message);
              return;
            }
            setBusy(true);
            try {
              await jsonRequest('/api/agents/' + agent.id + '/requests', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
              });
              setDone(true);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Customer name" name="name" autoComplete="name" />
          <div className="rh-grid">
            <Field label="Email" name="email" type="email" autoComplete="email" />
            <Field label="Mobile number" name="mobile" type="tel" autoComplete="tel" />
          </div>
          {kind === 'enquiry' ? (
            <>
              <Field
                label="Property requirements"
                name="requirements"
                placeholder="Property type, location and budget"
              />
              <label className="rh-field">
                Message
                <textarea required name="message" maxLength={2500} />
              </label>
            </>
          ) : (
            <>
              <div className="rh-grid">
                <Field
                  label="Preferred date"
                  type="date"
                  name="preferred_date"
                  min={new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })}
                />
                <Field label="Preferred time" type="time" name="preferred_time" />
              </div>
              <Field
                label="Appointment purpose"
                name="purpose"
                placeholder="What would you like to discuss?"
              />
              <label className="rh-field">
                Property of interest
                <select name="property_id">
                  <option value="">General consultation</option>
                  {agent.listings.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {error && (
            <p role="alert" className="rh-error">
              {error}
            </p>
          )}
          <button disabled={busy} className="rh-primary">
            {busy ? 'Sending…' : kind === 'enquiry' ? 'Send enquiry' : 'Request appointment'}
          </button>
        </form>
      )}
    </PartnerDialog>
  );
}

const EXPERIENCE_OPTIONS = [
  { value: '', label: 'Any experience' },
  { value: '1', label: '> 1 Year' },
  { value: '2', label: '> 2 Years' },
  { value: '3', label: '> 3 Years' },
  { value: '5', label: '> 5 Years' },
  { value: '10', label: '> 10 Years' },
  { value: '15', label: '> 15 Years' },
];

export default function Directory({ profileId }: { profileId?: string }) {
  const [agents, setAgents] = useState<PublicAgent[] | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [request, setRequest] = useState<{ agent: PublicAgent; kind: Kind } | null>(null);

  // Horizontal filter bar state
  const [nameQuery, setNameQuery] = useState('');
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [locationSearch, setLocationSearch] = useState('');
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([]);
  const [minExperience, setMinExperience] = useState('');
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<TabKind>('all');
  const [sortBy, setSortBy] = useState<SortKind>('featured');
  const [openDropdown, setOpenDropdown] = useState<DropdownKey>(null);
  const [expandedListings, setExpandedListings] = useState<Record<string, boolean>>({});

  const filterBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setError('');
    setAgents(null);
    jsonRequest<PublicAgent[] | PublicAgent>('/api/agents' + (profileId ? '/' + profileId : ''))
      .then((rows) => {
        if (active) setAgents(Array.isArray(rows) ? rows : [rows]);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [profileId, reload]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (filterBarRef.current && !filterBarRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdown(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const allLocations = useMemo(() => {
    if (!agents) return [];
    const set = new Set<string>();
    agents.forEach((a) => {
      if (a.city?.trim()) set.add(a.city.trim());
      a.locations.forEach((loc) => {
        if (loc.trim()) set.add(loc.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [agents]);

  const allLanguages = useMemo(() => {
    if (!agents) return [];
    const set = new Set<string>();
    agents.forEach((a) => {
      a.languages.forEach((lang) => {
        if (lang.trim()) set.add(lang.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [agents]);

  const visibleLocations = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    return q ? allLocations.filter((l) => l.toLowerCase().includes(q)) : allLocations;
  }, [allLocations, locationSearch]);

  const filtered = useMemo(() => {
    const q = nameQuery.trim().toLowerCase();
    const list = (agents || []).filter((a) => {
      if (q && !a.name.toLowerCase().includes(q) && !a.agency.toLowerCase().includes(q)) {
        return false;
      }
      if (selectedLocations.length > 0) {
        const agentLocs = [a.city, ...a.locations].map((l) => l.toLowerCase());
        const matchesLoc = selectedLocations.some((sel) =>
          agentLocs.some((al) => al.includes(sel.toLowerCase())),
        );
        if (!matchesLoc) return false;
      }
      if (selectedSpecialties.length > 0) {
        const matchesSpec = selectedSpecialties.some((s) => a.specializations.includes(s));
        if (!matchesSpec) return false;
      }
      if (minExperience && a.experience < Number(minExperience)) {
        return false;
      }
      if (selectedLanguages.length > 0) {
        const agentLangs = a.languages.map((l) => l.toLowerCase());
        const matchesLang = selectedLanguages.some((sel) =>
          agentLangs.includes(sel.toLowerCase()),
        );
        if (!matchesLang) return false;
      }
      if (activeTab === 'verified' && a.demo) return false;
      if (activeTab === 'agency' && a.agent_type !== 'Agency') return false;
      if (activeTab === 'individual' && a.agent_type !== 'Individual Broker') return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'experience') return b.experience - a.experience || a.name.localeCompare(b.name);
      if (sortBy === 'listings')
        return b.listings.length - a.listings.length || b.experience - a.experience;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      // featured: non-demo first, then listings + experience
      if (a.demo !== b.demo) return a.demo ? 1 : -1;
      return b.listings.length - a.listings.length || b.experience - a.experience;
    });
  }, [
    agents,
    nameQuery,
    selectedLocations,
    selectedSpecialties,
    minExperience,
    selectedLanguages,
    activeTab,
    sortBy,
  ]);

  const topAgents = useMemo(() => {
    if (!agents) return [];
    return [...agents]
      .sort((a, b) => {
        if (a.demo !== b.demo) return a.demo ? 1 : -1;
        return b.listings.length - a.listings.length || b.experience - a.experience;
      })
      .slice(0, 5);
  }, [agents]);

  const stats = useMemo(() => {
    const list = agents || [];
    const verified = list.filter((a) => !a.demo).length;
    const totalListings = list.reduce((sum, a) => sum + a.listings.length, 0);
    const cities = new Set(list.map((a) => a.city).filter(Boolean)).size;
    return { verified, totalListings, cities };
  }, [agents]);

  const hasActiveFilters =
    Boolean(nameQuery.trim()) ||
    selectedLocations.length > 0 ||
    selectedSpecialties.length > 0 ||
    Boolean(minExperience) ||
    selectedLanguages.length > 0 ||
    activeTab !== 'all';

  const clearAll = () => {
    setNameQuery('');
    setSelectedLocations([]);
    setLocationSearch('');
    setSelectedSpecialties([]);
    setMinExperience('');
    setSelectedLanguages([]);
    setActiveTab('all');
    setOpenDropdown(null);
  };

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  };

  const toggleListingsDrawer = (id: string) => {
    setExpandedListings((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const availableCount = filtered.filter((a) => !a.demo).length;
  const headingLocation =
    selectedLocations.length === 1 ? ` in ${selectedLocations[0]}` : '';

  // Single agent profile view (/agents/[id])
  if (profileId) {
    return (
      <main className="rh-directory">
        <div className="rh-page">
          <div className="rh-breadcrumb">
            <Link href="/">Home</Link>
            <span>/</span>
            <Link href="/agents">Real Estate Agents</Link>
          </div>
          <section aria-label="Agent profile">
            {error ? (
              <p role="alert" className="rh-error">
                {error}{' '}
                <button className="rh-link" onClick={() => setReload((v) => v + 1)}>
                  Retry
                </button>
              </p>
            ) : agents === null ? (
              <p role="status">Loading agents…</p>
            ) : (
              filtered.map((a) => (
                <article className="rh-agent-card" key={a.id}>
                  <div className="rh-identity">
                    <AgentAvatar agent={a} />
                    <div>
                      <span className="rh-badge">
                        {a.demo ? (
                          'Demo profile'
                        ) : (
                          <>
                            <BadgeCheck size={14} /> Verified partner
                          </>
                        )}
                      </span>
                      <h1>{a.name}</h1>
                      <p>{a.agency || a.agent_type}</p>
                    </div>
                  </div>
                  <p className="rh-meta">
                    <MapPin size={15} /> {a.city} <span>·</span> {a.experience} years of experience
                  </p>
                  <p>{a.languages.join(' · ')}</p>
                  <div className="rh-tags">
                    {a.specializations.map((s) => (
                      <span key={s}>{s}</span>
                    ))}
                  </div>
                  <div className="rh-profile-info">
                    <h3>Professional profile</h3>
                    <p>{a.biography || a.agent_type}</p>
                    <h3>Operating locations</h3>
                    <p>{a.locations.join(', ')}</p>
                    {!a.demo && (
                      <>
                        <h3>RERA registration</h3>
                        <p>
                          {a.rera_id} · {a.authority}
                          {a.expiry ? ' · Valid until ' + a.expiry : ''}
                        </p>
                      </>
                    )}
                  </div>
                  <div className="rh-actions">
                    <button
                      disabled={a.demo}
                      className="rh-primary"
                      onClick={() => setRequest({ agent: a, kind: 'enquiry' })}
                    >
                      Contact Agent
                    </button>
                    <button
                      disabled={a.demo}
                      className="rh-secondary"
                      onClick={() => setRequest({ agent: a, kind: 'appointment' })}
                    >
                      Book an Appointment
                    </button>
                    <Link className="rh-link" href={'/agents/' + a.id + '#listings'}>
                      View Active Listings ({a.listings.length})
                    </Link>
                  </div>
                  {a.demo && (
                    <small className="rh-muted">
                      Fictional demonstration profile. Enquiries and appointments open for approved
                      partners.
                    </small>
                  )}
                  <section id="listings" className="rh-profile-info">
                    <h3>Active listings ({a.listings.length})</h3>
                    {a.listings.length ? (
                      a.listings.map((p) => (
                        <p key={p.id}>
                          <Link className="rh-link" href={'/buy/' + p.id}>
                            {p.name}
                          </Link>
                        </p>
                      ))
                    ) : (
                      <p>No active properties listed.</p>
                    )}
                  </section>
                </article>
              ))
            )}
          </section>
          {request && <CustomerRequest {...request} close={() => setRequest(null)} />}
        </div>
      </main>
    );
  }

  // Full-width Agent Directory Dashboard (/agents)
  return (
    <main className="rh-directory rh-directory-full">
      {/* Top Horizontal Filter Bar */}
      <div className="rh-topbar-wrap" ref={filterBarRef}>
        <div className="rh-topbar">
          {/* Search input */}
          <div className="rh-topbar-search" role="search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search by agent name"
              placeholder="Search by agent name"
              value={nameQuery}
              onChange={(e) => setNameQuery(e.target.value)}
            />
            {nameQuery && (
              <button
                type="button"
                aria-label="Clear search"
                className="rh-topbar-clear-input"
                onClick={() => setNameQuery('')}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Location Dropdown */}
          <div className="rh-dd-wrap">
            <button
              type="button"
              className={`rh-dd-trigger ${selectedLocations.length ? 'is-active' : ''}`}
              aria-expanded={openDropdown === 'location'}
              onClick={() =>
                setOpenDropdown(openDropdown === 'location' ? null : 'location')
              }
            >
              <span>
                Location
                {selectedLocations.length > 0 && ` (${selectedLocations.length})`}
              </span>
              <ChevronDown size={15} />
            </button>
            {openDropdown === 'location' && (
              <div className="rh-dd-panel" role="region" aria-label="Filter by location">
                <div className="rh-dd-search">
                  <Search size={14} />
                  <input
                    type="text"
                    placeholder="Search Location"
                    value={locationSearch}
                    onChange={(e) => setLocationSearch(e.target.value)}
                  />
                </div>
                <div className="rh-dd-list">
                  {visibleLocations.length ? (
                    visibleLocations.map((loc) => {
                      const checked = selectedLocations.includes(loc);
                      return (
                        <label key={loc} className="rh-dd-option">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              toggleItem(selectedLocations, setSelectedLocations, loc)
                            }
                          />
                          <span>{loc}</span>
                        </label>
                      );
                    })
                  ) : (
                    <p className="rh-dd-empty">No locations found</p>
                  )}
                </div>
                <div className="rh-dd-footer">
                  <button type="button" onClick={() => setSelectedLocations([])}>
                    Clear All
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Property Type / Specialization Dropdown */}
          <div className="rh-dd-wrap">
            <button
              type="button"
              className={`rh-dd-trigger ${selectedSpecialties.length ? 'is-active' : ''}`}
              aria-expanded={openDropdown === 'specialization'}
              onClick={() =>
                setOpenDropdown(openDropdown === 'specialization' ? null : 'specialization')
              }
            >
              <span>
                Property Type
                {selectedSpecialties.length > 0 && ` (${selectedSpecialties.length})`}
              </span>
              <ChevronDown size={15} />
            </button>
            {openDropdown === 'specialization' && (
              <div className="rh-dd-panel" role="region" aria-label="Filter by property type">
                <div className="rh-dd-list">
                  {specialties.map((spec) => {
                    const checked = selectedSpecialties.includes(spec);
                    return (
                      <label key={spec} className="rh-dd-option">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            toggleItem(selectedSpecialties, setSelectedSpecialties, spec)
                          }
                        />
                        <span>{spec}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="rh-dd-footer">
                  <button type="button" onClick={() => setSelectedSpecialties([])}>
                    Clear All
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* By Experience Dropdown */}
          <div className="rh-dd-wrap">
            <button
              type="button"
              className={`rh-dd-trigger ${minExperience ? 'is-active' : ''}`}
              aria-expanded={openDropdown === 'experience'}
              onClick={() =>
                setOpenDropdown(openDropdown === 'experience' ? null : 'experience')
              }
            >
              <span>
                {minExperience ? `> ${minExperience} Years` : 'By Experience'}
              </span>
              <ChevronDown size={15} />
            </button>
            {openDropdown === 'experience' && (
              <div className="rh-dd-panel rh-dd-panel-sm" role="region" aria-label="Filter by experience">
                <div className="rh-dd-list">
                  {EXPERIENCE_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.value || 'any'}
                      className={`rh-dd-radio ${minExperience === opt.value ? 'is-selected' : ''}`}
                      onClick={() => {
                        setMinExperience(opt.value);
                        setOpenDropdown(null);
                      }}
                    >
                      <span>{opt.label}</span>
                      {minExperience === opt.value && <Check size={14} />}
                    </button>
                  ))}
                </div>
                <div className="rh-dd-footer">
                  <button type="button" onClick={() => setMinExperience('')}>
                    Clear All
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Language Dropdown */}
          <div className="rh-dd-wrap">
            <button
              type="button"
              className={`rh-dd-trigger ${selectedLanguages.length ? 'is-active' : ''}`}
              aria-expanded={openDropdown === 'language'}
              onClick={() =>
                setOpenDropdown(openDropdown === 'language' ? null : 'language')
              }
            >
              <span>
                Language
                {selectedLanguages.length > 0 && ` (${selectedLanguages.length})`}
              </span>
              <ChevronDown size={15} />
            </button>
            {openDropdown === 'language' && (
              <div className="rh-dd-panel rh-dd-panel-sm" role="region" aria-label="Filter by language">
                <div className="rh-dd-list">
                  {allLanguages.length ? (
                    allLanguages.map((lang) => {
                      const checked = selectedLanguages.includes(lang);
                      return (
                        <label key={lang} className="rh-dd-option">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              toggleItem(selectedLanguages, setSelectedLanguages, lang)
                            }
                          />
                          <span>{lang}</span>
                        </label>
                      );
                    })
                  ) : (
                    <p className="rh-dd-empty">No languages listed</p>
                  )}
                </div>
                <div className="rh-dd-footer">
                  <button type="button" onClick={() => setSelectedLanguages([])}>
                    Clear All
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sort Select */}
          <div className="rh-topbar-sort">
            <label className="sr-only" htmlFor="rh-agent-sort">
              Sort agents
            </label>
            <select
              id="rh-agent-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKind)}
            >
              <option value="featured">Sort: Featured</option>
              <option value="experience">Most Experienced</option>
              <option value="listings">Most Active Listings</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button type="button" className="rh-topbar-clearall" onClick={clearAll}>
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Full-Width Content Container (No Extra Side Space) */}
      <div className="rh-full-container">
        <div className="rh-breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <span>Real Estate Agents{headingLocation}</span>
        </div>

        <div className="rh-dir-header-row">
          <div>
            <h1>Real Estate Agents{headingLocation}</h1>
            <p className="rh-count">
              {agents === null
                ? 'Loading agents…'
                : `${availableCount} available ${availableCount === 1 ? 'agent' : 'agents'}${
                    filtered.some((a) => a.demo) ? ' · 1 demo profile' : ''
                  }`}
            </p>
          </div>

          {/* Quick Category Pills */}
          <div className="rh-pill-tabs" role="tablist" aria-label="Agent categories">
            {(
              [
                ['all', 'All Agents'],
                ['verified', 'Verified Partners'],
                ['agency', 'Agencies'],
                ['individual', 'Individual Brokers'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeTab === key}
                className={`rh-pill-tab ${activeTab === key ? 'is-active' : ''}`}
                onClick={() => setActiveTab(key)}
              >
                {key === 'verified' && <BadgeCheck size={14} />}
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Active filter chips */}
        {hasActiveFilters && (
          <div className="rh-active-chips">
            {selectedLocations.map((loc) => (
              <button
                key={'loc-' + loc}
                type="button"
                className="rh-chip"
                onClick={() => toggleItem(selectedLocations, setSelectedLocations, loc)}
              >
                <MapPin size={12} /> {loc} <X size={12} />
              </button>
            ))}
            {selectedSpecialties.map((spec) => (
              <button
                key={'spec-' + spec}
                type="button"
                className="rh-chip"
                onClick={() => toggleItem(selectedSpecialties, setSelectedSpecialties, spec)}
              >
                {spec} <X size={12} />
              </button>
            ))}
            {minExperience && (
              <button
                type="button"
                className="rh-chip"
                onClick={() => setMinExperience('')}
              >
                &gt; {minExperience} Years <X size={12} />
              </button>
            )}
            {selectedLanguages.map((lang) => (
              <button
                key={'lang-' + lang}
                type="button"
                className="rh-chip"
                onClick={() => toggleItem(selectedLanguages, setSelectedLanguages, lang)}
              >
                {lang} <X size={12} />
              </button>
            ))}
          </div>
        )}

        {/* Main 2-Column Layout: Agent Cards + Top Rated Sidebar */}
        <div className="rh-board-grid">
          <section className="rh-board-main" aria-label="Agent results">
            {error ? (
              <p role="alert" className="rh-error">
                {error}{' '}
                <button className="rh-link" onClick={() => setReload((v) => v + 1)}>
                  Retry
                </button>
              </p>
            ) : agents === null ? (
              <div className="rh-panel">Loading real estate agents…</div>
            ) : !filtered.length ? (
              <div className="rh-panel rh-empty-state">
                <p>No agents match your current filters.</p>
                {hasActiveFilters && (
                  <button type="button" className="rh-secondary" onClick={clearAll}>
                    Reset all filters
                  </button>
                )}
              </div>
            ) : (
              <div className="rh-card-stack">
                {filtered.map((a) => {
                  const isExpanded = Boolean(expandedListings[a.id]);
                  return (
                    <article className="rh-agent-row-card" key={a.id}>
                      <div className="rh-row-avatar-col">
                        <AgentAvatar agent={a} />
                      </div>

                      <div className="rh-row-info-col">
                        <div className="rh-row-badges">
                          <span className={`rh-badge ${a.demo ? 'is-demo' : 'is-verified'}`}>
                            {a.demo ? (
                              'Demo profile'
                            ) : (
                              <>
                                <BadgeCheck size={13} /> Verified partner
                              </>
                            )}
                          </span>
                          {!a.demo && a.rera_id && (
                            <span className="rh-badge-rera">
                              <ShieldCheck size={12} /> RERA {a.rera_id}
                            </span>
                          )}
                        </div>

                        <h2 className="rh-row-name">
                          <Link href={'/agents/' + a.id}>{a.name}</Link>
                        </h2>

                        <p className="rh-row-sub">
                          <span className="rh-row-agency">
                            <Building2 size={13} /> {a.agency || a.agent_type}
                          </span>
                          <span className="rh-dot">•</span>
                          <span className="rh-row-loc">
                            <MapPin size={13} /> {a.city}
                            {a.locations.length > 0 &&
                              ` (${a.locations.slice(0, 2).join(', ')}${
                                a.locations.length > 2 ? ` +${a.locations.length - 2}` : ''
                              })`}
                          </span>
                        </p>

                        <p className="rh-row-meta">
                          <span>{a.languages.join(' / ')}</span>
                          <span className="rh-dot">•</span>
                          <span>
                            {a.experience} {a.experience === 1 ? 'Year' : 'Years'} Experience
                          </span>
                        </p>

                        <div className="rh-row-specs">
                          <span className="rh-spec-label">Specialization:</span>
                          {a.specializations.map((s) => (
                            <span className="rh-spec-tag" key={s}>
                              {s}
                            </span>
                          ))}
                        </div>

                        <div className="rh-row-listings-bar">
                          {a.listings.length > 0 ? (
                            <button
                              type="button"
                              className={`rh-listings-pill ${isExpanded ? 'is-open' : ''}`}
                              onClick={() => toggleListingsDrawer(a.id)}
                            >
                              <span>Active Listings ({a.listings.length})</span>
                              <ChevronDown size={14} />
                            </button>
                          ) : (
                            <Link
                              className="rh-listings-pill is-link"
                              href={'/agents/' + a.id + '#listings'}
                            >
                              <span>Active Listings (0)</span>
                            </Link>
                          )}
                          <Link className="rh-profile-link" href={'/agents/' + a.id}>
                            View Profile <ArrowUpRight size={13} />
                          </Link>
                        </div>

                        {isExpanded && a.listings.length > 0 && (
                          <div className="rh-listings-drawer">
                            {a.listings.map((p) => (
                              <Link key={p.id} href={'/buy/' + p.id} className="rh-listing-chip">
                                <span>{p.name}</span>
                                <ArrowUpRight size={12} />
                              </Link>
                            ))}
                          </div>
                        )}

                        {a.demo && (
                          <small className="rh-muted rh-demo-note">
                            Fictional demonstration profile. Enquiries and appointments open for
                            approved partners.
                          </small>
                        )}
                      </div>

                      <div className="rh-row-actions-col">
                        <button
                          type="button"
                          disabled={a.demo}
                          className="rh-secondary rh-btn-full"
                          onClick={() => setRequest({ agent: a, kind: 'appointment' })}
                        >
                          <Calendar size={15} /> Book an Appointment
                        </button>
                        <button
                          type="button"
                          disabled={a.demo}
                          className="rh-primary rh-btn-full"
                          onClick={() => setRequest({ agent: a, kind: 'enquiry' })}
                        >
                          <MessageSquare size={15} /> Contact Agent
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Sticky Sidebar: Top Rated Agents + RealHouz Insights */}
          <aside className="rh-board-aside" aria-label="Featured and top rated agents">
            <div className="rh-aside-card">
              <div className="rh-aside-head">
                <span className="rh-aside-crown">
                  <Crown size={18} />
                </span>
                <div>
                  <h2>Top Rated Agents</h2>
                  <p>Most experienced &amp; active partners</p>
                </div>
              </div>

              {agents === null ? (
                <p className="rh-muted">Loading…</p>
              ) : topAgents.length === 0 ? (
                <p className="rh-muted">No agents available yet.</p>
              ) : (
                <ol className="rh-top-list">
                  {topAgents.map((agent, idx) => (
                    <li key={agent.id} className="rh-top-item">
                      <span className="rh-rank-badge">{idx + 1}</span>
                      <AgentAvatar agent={agent} />
                      <div className="rh-top-info">
                        <Link href={'/agents/' + agent.id} className="rh-top-name">
                          {agent.name}
                        </Link>
                        <span className="rh-top-sub">
                          {agent.agency || agent.agent_type} · {agent.city}
                        </span>
                      </div>
                      <span className="rh-top-metric" title={`${agent.experience} years experience`}>
                        {agent.experience}y
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="rh-aside-card rh-aside-stats-card">
              <div className="rh-aside-head">
                <span className="rh-aside-crown">
                  <Sparkles size={17} />
                </span>
                <div>
                  <h2>RealHouz Network</h2>
                  <p>Verified local property experts</p>
                </div>
              </div>
              <div className="rh-stats-grid">
                <div>
                  <strong>{stats.verified}</strong>
                  <span>Verified Partners</span>
                </div>
                <div>
                  <strong>{stats.totalListings}</strong>
                  <span>Active Listings</span>
                </div>
                <div>
                  <strong>{stats.cities}</strong>
                  <span>Cities Covered</span>
                </div>
              </div>
              <p className="rh-aside-note">
                Every RealHouz partner undergoes RERA verification before appearing in the public
                directory.
              </p>
            </div>
          </aside>
        </div>

        {request && <CustomerRequest {...request} close={() => setRequest(null)} />}
      </div>
    </main>
  );
}
