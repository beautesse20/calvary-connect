'use client';

import { useState, useTransition } from 'react';
import { setReviewStatus } from '@/app/tableau-bord-admin/actions';
import { formatDateTime } from '@/lib/format';
import { IconStarFilled } from './icons';
import { useLocale } from './LocaleProvider';

export type ReviewWithMeta = {
  id: string;
  business_id: string;
  author_id: string;
  rating: number;
  comment: string | null;
  status: 'visible' | 'flagged' | 'removed';
  created_at: string;
  businesses: { name: string } | null;
  profiles: { full_name: string | null } | null;
};

export default function ReviewModerationClient({ reviews }: { reviews: ReviewWithMeta[] }) {
  const { dict, locale } = useLocale();
  const [, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [list, setList] = useState(reviews);

  function updateStatus(reviewId: string, status: 'visible' | 'flagged' | 'removed') {
    setBusyId(reviewId);
    startTransition(async () => {
      const res = await setReviewStatus(reviewId, status);
      setBusyId(null);
      if (!res.error) {
        setList((prev) => prev.map((r) => (r.id === reviewId ? { ...r, status } : r)));
      }
    });
  }

  const statusLabel = (status: ReviewWithMeta['status']) =>
    status === 'visible'
      ? dict.dashboardAdmin.reviewStatusVisible
      : status === 'flagged'
        ? dict.dashboardAdmin.reviewStatusFlagged
        : dict.dashboardAdmin.reviewStatusRemoved;

  return (
    <main className="dash-main">
      <div className="dash-head">
        <div>
          <h1>{dict.dashboardAdmin.reviewsTitle}</h1>
          <p>{dict.dashboardAdmin.reviewsSub}</p>
        </div>
      </div>

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>{dict.dashboardAdmin.reviewFor}</th>
              <th>{dict.dashboardAdmin.reviewBy}</th>
              <th>{dict.dashboardAdmin.status}</th>
              <th>{dict.dashboardAdmin.actions}</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  {dict.dashboardAdmin.noReviews}
                </td>
              </tr>
            ) : (
              list.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="row-title">{r.businesses?.name || '—'}</div>
                    <div className="row-sub" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <IconStarFilled width={11} height={11} />
                      <span>{r.rating}/5 · {r.comment}</span>
                    </div>
                  </td>
                  <td>
                    <div>{r.profiles?.full_name || dict.dashboardBusiness.member}</div>
                    <div className="row-sub">{formatDateTime(r.created_at, locale)}</div>
                  </td>
                  <td>
                    <span
                      className={`status-pill ${r.status === 'visible' ? 'status-active' : r.status === 'flagged' ? 'status-pending' : 'status-rejected'}`}
                    >
                      {statusLabel(r.status)}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions">
                      {r.status !== 'flagged' && (
                        <button
                          className="btn btn-outline btn-sm"
                          disabled={busyId === r.id}
                          onClick={() => updateStatus(r.id, 'flagged')}
                        >
                          {dict.dashboardAdmin.flagReview}
                        </button>
                      )}
                      {r.status !== 'removed' && (
                        <button
                          className="btn btn-danger-outline btn-sm"
                          disabled={busyId === r.id}
                          onClick={() => updateStatus(r.id, 'removed')}
                        >
                          {dict.dashboardAdmin.removeReview}
                        </button>
                      )}
                      {r.status !== 'visible' && (
                        <button
                          className="btn btn-outline btn-sm"
                          disabled={busyId === r.id}
                          onClick={() => updateStatus(r.id, 'visible')}
                        >
                          {dict.dashboardAdmin.restoreReview}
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
    </main>
  );
}
