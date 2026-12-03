'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import type { Business, BusinessDocument, Message } from '@/lib/types';
import { timeAgo, quote, formatDateTime } from '@/lib/format';
import {
  approveBusiness,
  deactivateBusiness,
  promoteToAdmin,
  reactivateBusiness,
  rejectBusiness,
  setContactMessageRead,
  setPaymentStatus,
} from '@/app/tableau-bord-admin/actions';
import { useLocale } from './LocaleProvider';

export default function AdminDashboardClient({
  pending,
  active,
  documents,
  contactMessages,
}: {
  pending: Business[];
  active: Business[];
  documents: BusinessDocument[];
  contactMessages: Message[];
}) {
  const { dict, locale } = useLocale();
  const [, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Business | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [deactivateTarget, setDeactivateTarget] = useState<Business | null>(null);
  const [deactivateReason, setDeactivateReason] = useState('');
  const [addAdminOpen, setAddAdminOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [docsTarget, setDocsTarget] = useState<Business | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [contactList, setContactList] = useState(contactMessages);
  const [openContactId, setOpenContactId] = useState<string | null>(null);

  function toggleContact(m: Message) {
    const opening = openContactId !== m.id;
    setOpenContactId(opening ? m.id : null);
    if (opening && m.status === 'unread') {
      setContactList((prev) => prev.map((x) => (x.id === m.id ? { ...x, status: 'read' } : x)));
      startTransition(async () => {
        await setContactMessageRead(m.id, true);
      });
    }
  }

  function statusLabel(b: Business) {
    if (b.status === 'approved') return dict.dashboardAdmin.published;
    if (b.status === 'rejected') return dict.dashboardBusiness.statRejected;
    return dict.dashboardAdmin.deactivated;
  }

  function categoryName(b: Business) {
    if (!b.categories) return dict.dashboardAdmin.other;
    return locale === 'en' ? b.categories.name_en : b.categories.name_fr;
  }

  function docLabel(t: string) {
    return t === 'enregistrement' ? dict.dashboardAdmin.docRegistration : dict.dashboardAdmin.docIdentity;
  }

  function handleApprove(b: Business) {
    setBusyId(b.id);
    setFeedback(null);
    startTransition(async () => {
      const res = await approveBusiness(b.id);
      setBusyId(null);
      if (res.error) setFeedback({ type: 'error', text: res.error });
      else setFeedback({ type: 'success', text: `${quote(b.name, locale)} ${dict.dashboardAdmin.approvedFeedback}` });
    });
  }

  function confirmReject() {
    if (!rejectTarget) return;
    const target = rejectTarget;
    setBusyId(target.id);
    startTransition(async () => {
      const res = await rejectBusiness(target.id, rejectReason);
      setBusyId(null);
      setRejectTarget(null);
      setRejectReason('');
      if (res.error) setFeedback({ type: 'error', text: res.error });
      else setFeedback({ type: 'success', text: `${quote(target.name, locale)} ${dict.dashboardAdmin.rejectedFeedback}` });
    });
  }

  function confirmDeactivate() {
    if (!deactivateTarget) return;
    const target = deactivateTarget;
    setBusyId(target.id);
    startTransition(async () => {
      const res = await deactivateBusiness(target.id, deactivateReason);
      setBusyId(null);
      setDeactivateTarget(null);
      setDeactivateReason('');
      if (res.error) setFeedback({ type: 'error', text: res.error });
      else setFeedback({ type: 'success', text: `${quote(target.name, locale)} ${dict.dashboardAdmin.deactivatedFeedback}` });
    });
  }

  function handleReactivate(b: Business) {
    setBusyId(b.id);
    startTransition(async () => {
      const res = await reactivateBusiness(b.id);
      setBusyId(null);
      if (res.error) setFeedback({ type: 'error', text: res.error });
      else setFeedback({ type: 'success', text: `${quote(b.name, locale)} ${dict.dashboardAdmin.reactivatedFeedback}` });
    });
  }

  function handleTogglePayment(b: Business) {
    setBusyId(b.id);
    startTransition(async () => {
      const res = await setPaymentStatus(b.id, b.payment_status === 'active' ? 'none' : 'active');
      setBusyId(null);
      if (res.error) setFeedback({ type: 'error', text: res.error });
    });
  }

  function handleAddAdmin(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await promoteToAdmin(adminEmail);
      if (res.error) {
        setFeedback({ type: 'error', text: res.error });
      } else {
        setFeedback({ type: 'success', text: `${adminEmail} ${dict.dashboardAdmin.adminPromotedFeedback}` });
        setAddAdminOpen(false);
        setAdminEmail('');
      }
    });
  }

  return (
    <main className="dash-main">
      <div className="dash-head">
        <div>
          <h1>{dict.dashboardAdmin.pendingTitle}</h1>
          <p>
            {pending.length} {dict.dashboardAdmin.pendingSub}
          </p>
        </div>
        <button className="btn btn-outline" onClick={() => setAddAdminOpen(true)}>
          <svg className="i" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          {dict.dashboardAdmin.addAdmin}
        </button>
      </div>

      {feedback && <div className={feedback.type === 'error' ? 'form-alert' : 'form-success'}>{feedback.text}</div>}

      <div className="table-card" style={{ marginBottom: 24 }}>
        <table>
          <thead>
            <tr>
              <th>{dict.dashboardAdmin.business}</th>
              <th>{dict.dashboardAdmin.profileType}</th>
              <th>{dict.dashboardAdmin.submitted}</th>
              <th>{dict.dashboardAdmin.actions}</th>
            </tr>
          </thead>
          <tbody>
            {pending.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  {dict.dashboardAdmin.noPending}
                </td>
              </tr>
            ) : (
              pending.map((b) => (
                <tr key={b.id}>
                  <td>
                    <div className="row-title">{b.name}</div>
                    <div className="row-sub">
                      {categoryName(b)} · {b.city || 'BC'}
                    </div>
                  </td>
                  <td>
                    <span
                      className="status-pill"
                      style={
                        b.profile_type === 'registered'
                          ? { background: 'var(--green-bg)', color: 'var(--green)' }
                          : { background: 'var(--blue-100)', color: 'var(--blue-700)' }
                      }
                    >
                      {b.profile_type === 'registered' ? dict.business.registered : dict.business.independent}
                    </span>
                  </td>
                  <td>{timeAgo(b.created_at, locale)}</td>
                  <td>
                    <div className="table-actions">
                      <Link href={`/entreprises/${b.id}`} className="icon-btn" title={dict.dashboardAdmin.viewListing}>
                        <svg className="i" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </Link>
                      <button className="icon-btn" title={dict.dashboardAdmin.viewDocuments} onClick={() => setDocsTarget(b)}>
                        <svg className="i" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                      </button>
                      <button className="btn btn-primary btn-sm" onClick={() => handleApprove(b)} disabled={busyId === b.id}>
                        {busyId === b.id ? <span className="spinner" /> : dict.dashboardAdmin.approve}
                      </button>
                      <button className="btn btn-danger-outline btn-sm" onClick={() => setRejectTarget(b)}>
                        {dict.dashboardAdmin.reject}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="dash-head">
        <div>
          <h2 style={{ fontSize: 18, color: 'var(--blue-900)' }}>{dict.dashboardAdmin.activeBusinesses}</h2>
        </div>
      </div>
      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>{dict.dashboardAdmin.business}</th>
              <th>{dict.dashboardAdmin.status}</th>
              <th>{dict.dashboardAdmin.subscription}</th>
              <th>{dict.dashboardAdmin.actions}</th>
            </tr>
          </thead>
          <tbody>
            {active.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  {dict.dashboardAdmin.noActive}
                </td>
              </tr>
            ) : (
              active.map((b) => (
                <tr key={b.id}>
                  <td>
                    <div className="row-title">{b.name}</div>
                    <div className="row-sub">
                      {categoryName(b)} · {b.city || 'BC'}
                    </div>
                  </td>
                  <td>
                    <span className={`status-pill ${b.status === 'approved' ? 'status-active' : 'status-rejected'}`}>
                      {statusLabel(b)}
                    </span>
                  </td>
                  <td>
                    {b.payment_status === 'active' ? dict.dashboardBusiness.active : dict.dashboardBusiness.inactive} ·{' '}
                    {b.profile_type === 'registered'
                      ? `${dict.pricing.priceRegistered}${dict.pricing.perYearShort}`
                      : `${dict.pricing.priceIndependent}${dict.pricing.perYearShort}`}
                  </td>
                  <td>
                    <div className="table-actions">
                      <Link href={`/entreprises/${b.id}`} className="icon-btn" title={dict.dashboardAdmin.viewListing}>
                        <svg className="i" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </Link>
                      <button className="icon-btn" title={dict.dashboardAdmin.viewDocuments} onClick={() => setDocsTarget(b)}>
                        <svg className="i" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                      </button>
                      <button className="btn btn-outline btn-sm" onClick={() => handleTogglePayment(b)} disabled={busyId === b.id}>
                        {busyId === b.id ? (
                          <span className="spinner dark" />
                        ) : b.payment_status === 'active' ? (
                          dict.dashboardAdmin.markUnpaid
                        ) : (
                          dict.dashboardAdmin.markPaid
                        )}
                      </button>
                      {b.status === 'approved' ? (
                        <button className="btn btn-danger-outline btn-sm" onClick={() => setDeactivateTarget(b)}>
                          {dict.dashboardAdmin.deactivate}
                        </button>
                      ) : (
                        <button className="btn btn-outline btn-sm" onClick={() => handleReactivate(b)} disabled={busyId === b.id}>
                          {busyId === b.id ? (
                            <span className="spinner dark" />
                          ) : b.status === 'rejected' ? (
                            dict.dashboardAdmin.approve
                          ) : (
                            dict.dashboardAdmin.reactivate
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="dash-head" style={{ marginTop: 32 }}>
        <div>
          <h2 style={{ fontSize: 18, color: 'var(--blue-900)' }}>{dict.dashboardAdmin.contactMessagesTitle}</h2>
          <p>
            {contactList.filter((m) => m.status === 'unread').length} {dict.dashboardBusiness.unreadPlural}
          </p>
        </div>
      </div>
      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>{dict.dashboardBusiness.recentMessage}</th>
              <th>{dict.dashboardBusiness.from}</th>
              <th>{dict.dashboardBusiness.received}</th>
              <th>{dict.dashboardBusiness.status}</th>
            </tr>
          </thead>
          <tbody>
            {contactList.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  {dict.dashboardAdmin.noContactMessages}
                </td>
              </tr>
            ) : (
              contactList.map((m) => (
                <tr key={m.id} onClick={() => toggleContact(m)} style={{ cursor: 'pointer', verticalAlign: 'top' }}>
                  <td>
                    <div className="row-title">{m.sender_name || dict.dashboardBusiness.member}</div>
                    <div className="row-sub" style={{ whiteSpace: openContactId === m.id ? 'pre-wrap' : undefined }}>
                      {openContactId === m.id
                        ? m.content
                        : quote(`${m.content.slice(0, 80)}${m.content.length > 80 ? '…' : ''}`, locale)}
                    </div>
                  </td>
                  <td>
                    {m.sender_email ? (
                      <a
                        href={`mailto:${m.sender_email}`}
                        onClick={(e) => e.stopPropagation()}
                        style={{ color: 'var(--blue-700)', fontWeight: 600 }}
                      >
                        {m.sender_email}
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>{formatDateTime(m.created_at, locale)}</td>
                  <td>
                    <span className={`status-pill ${m.status === 'unread' ? 'status-pending' : 'status-active'}`}>
                      {m.status === 'unread' ? dict.dashboardBusiness.unreadLabel : dict.dashboardBusiness.read}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {rejectTarget && (
        <div className="modal-overlay">
          <div className="modal-box" style={{ textAlign: 'left' }}>
            <h3 style={{ textAlign: 'center' }}>
              {dict.dashboardAdmin.rejectTitle} {quote(rejectTarget.name, locale)} ?
            </h3>
            <p style={{ textAlign: 'center' }}>{dict.dashboardAdmin.rejectText}</p>
            <div className="form-group">
              <textarea
                className="form-control"
                placeholder={dict.dashboardAdmin.rejectPlaceholder}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-outline btn-block" onClick={() => setRejectTarget(null)}>
                {dict.common.cancel}
              </button>
              <button className="btn btn-primary btn-block" style={{ background: 'var(--red)', boxShadow: 'none' }} onClick={confirmReject}>
                {dict.dashboardAdmin.confirmReject}
              </button>
            </div>
          </div>
        </div>
      )}

      {deactivateTarget && (
        <div className="modal-overlay">
          <div className="modal-box">
            <div className="icon-wrap">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <h3>{dict.dashboardAdmin.deactivateTitle}</h3>
            <p>{dict.dashboardAdmin.deactivateText}</p>
            <div className="form-group" style={{ textAlign: 'left' }}>
              <textarea
                className="form-control"
                placeholder={dict.dashboardAdmin.deactivateReasonPlaceholder}
                value={deactivateReason}
                onChange={(e) => setDeactivateReason(e.target.value)}
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-outline btn-block" onClick={() => setDeactivateTarget(null)}>
                {dict.common.cancel}
              </button>
              <button className="btn btn-primary btn-block" style={{ background: 'var(--red)', boxShadow: 'none' }} onClick={confirmDeactivate}>
                {dict.dashboardAdmin.confirmDeactivate}
              </button>
            </div>
          </div>
        </div>
      )}

      {docsTarget && (
        <div className="modal-overlay" onClick={() => setDocsTarget(null)}>
          <div className="modal-box" style={{ textAlign: 'left', maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ textAlign: 'center', marginBottom: 4 }}>{docsTarget.name}</h3>
            <p style={{ textAlign: 'center' }}>{dict.dashboardAdmin.documentsSubtitle}</p>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 13.5, fontWeight: 700, display: 'block', marginBottom: 6 }}>
                {dict.dashboardAdmin.logoLabel}
              </label>
              {docsTarget.logo_url ? (
                <img
                  src={docsTarget.logo_url}
                  alt=""
                  style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', border: '1px solid var(--border)' }}
                />
              ) : (
                <span className="account-empty">{dict.dashboardAdmin.noLogo}</span>
              )}
            </div>

            {['enregistrement', 'identite'].map((docType) => {
              const doc = documents.find((d) => d.business_id === docsTarget.id && d.doc_type === docType);
              return (
                <div key={docType} style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: 13.5, fontWeight: 700, display: 'block', marginBottom: 6 }}>
                    {docLabel(docType)}
                  </label>
                  {doc && doc.signedUrl ? (
                    <a href={doc.signedUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm btn-block">
                      {dict.dashboardAdmin.viewDocument}
                    </a>
                  ) : (
                    <span className="account-empty">{dict.dashboardAdmin.noDocuments}</span>
                  )}
                </div>
              );
            })}

            <div className="modal-actions" style={{ marginTop: 10 }}>
              <button className="btn btn-outline btn-block" onClick={() => setDocsTarget(null)}>
                {dict.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {addAdminOpen && (
        <div className="modal-overlay">
          <div className="modal-box" style={{ textAlign: 'left' }}>
            <h3 style={{ textAlign: 'center', marginBottom: 4 }}>{dict.dashboardAdmin.addAdminTitle}</h3>
            <p style={{ textAlign: 'center' }}>{dict.dashboardAdmin.addAdminText}</p>
            <form onSubmit={handleAddAdmin}>
              <div className="form-group">
                <label>{dict.dashboardAdmin.emailLabel}</label>
                <input
                  type="email"
                  className="form-control"
                  placeholder="collegue@exemple.com"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  required
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline btn-block" onClick={() => setAddAdminOpen(false)}>
                  {dict.common.cancel}
                </button>
                <button type="submit" className="btn btn-primary btn-block">
                  {dict.dashboardAdmin.promote}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
