import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
// S-004R lock banner (WP-CS004R-07). §12.3 owner chip, §12.5 read-only cause, §12.6 conflict panel.
// TASK-0005: holder name, Refresh (read-only), "session ended" with Re-open, connection-lost notice.
import type { LockBanner } from '../hooks/useReviewLock';

export const UNDER_REVIEW_TITLE = 'Document Under Review';
export const underReviewText = (name: string) =>
  `This document is currently being reviewed by ${name}. You can view the document in read-only mode. Editing is unavailable until the current review session ends.`;

const READ_ONLY_COPY: Record<string, string> = {
  'no-permission': 'You need Review Work permission to edit this review.',
  'assigned-else': 'This review is assigned to another reviewer.',
  terminal: 'This review is completed and is read-only.',
  'connection-lost': 'Connection lost. Editing is paused and we are retrying. Your edits are kept.',
};

const SESSION_ENDED_COPY: Record<string, string> = {
  expired: 'Your review session ended.',
  'session-expired': 'Your review session ended.',
  inactive: 'Your review session ended because of inactivity.',
  'session-replaced': 'Your review session ended because the review was opened in another tab or window.',
  'released-by-admin': 'Your review session ended because an administrator released the lock.',
};

export function ReviewLockBanner({
  banner,
  onRefresh,
  onExtend,
  onReopen,
  onReleaseLock,
  hasUnsavedEdits = false,
}: {
  banner: LockBanner;
  onRefresh?: () => void;
  onExtend?: () => void;
  onReopen?: () => void;
  /** Only passed for users with Review.ForceUnlock while another reviewer holds the lock. */
  onReleaseLock?: () => void;
  hasUnsavedEdits?: boolean;
}) {
  if (!banner) return null;

  if (banner.mode === 'owner') {
    return (
      <div className="review-lock-banner review-lock-banner--owner" role="status">
        <span>Locked by you</span>
        {onExtend && (
          <ButtonComponent type="button" onClick={onExtend} cssClass="review-lock-banner__action">
            Extend lock
          </ButtonComponent>
        )}
      </div>
    );
  }

  // Another reviewer holds the lock. One Refresh action reloads the latest saved values and lock state
  // (and this page takes the lock itself once it is free); "Back to Review Queue" lives in the page header.
  if (banner.mode === 'conflict') {
    return (
      <div className="review-lock-banner review-lock-banner--conflict" role="alert">
        <div className="review-lock-banner__body">
          <strong>{UNDER_REVIEW_TITLE}</strong>
          <p>{underReviewText(banner.lockedByName)}</p>
        </div>
        {(onRefresh || onReleaseLock) && (
          <div className="review-lock-banner__actions">
            {onRefresh && <ButtonComponent type="button" cssClass="secondary-button" onClick={onRefresh}>Refresh</ButtonComponent>}
            {onReleaseLock && <ButtonComponent type="button" cssClass="secondary-button review-lock-banner__release" onClick={onReleaseLock}>Release Review Lock</ButtonComponent>}
          </div>
        )}
      </div>
    );
  }

  if (banner.cause in SESSION_ENDED_COPY) {
    return (
      <div className="review-lock-banner review-lock-banner--ended" role="alert">
        <strong>{SESSION_ENDED_COPY[banner.cause]}</strong>
        {hasUnsavedEdits && (
          <p>Your edits stay visible until you leave but cannot be saved without a new lock.</p>
        )}
        <div className="review-lock-banner__actions">
          {onReopen && <ButtonComponent type="button" cssClass="secondary-button" onClick={onReopen}>Re-open</ButtonComponent>}
        </div>
      </div>
    );
  }

  if (banner.cause === 'other-owner') {
    return (
      <div className="review-lock-banner review-lock-banner--read-only" role="status">
        <div className="review-lock-banner__body">
          <strong>{UNDER_REVIEW_TITLE}</strong>
          <p>{underReviewText(banner.holderName ?? 'another reviewer')}</p>
        </div>
        {(onRefresh || onReleaseLock) && (
          <div className="review-lock-banner__actions">
            {onRefresh && <ButtonComponent type="button" cssClass="secondary-button" onClick={onRefresh}>Refresh</ButtonComponent>}
            {onReleaseLock && <ButtonComponent type="button" cssClass="secondary-button review-lock-banner__release" onClick={onReleaseLock}>Release Review Lock</ButtonComponent>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="review-lock-banner review-lock-banner--read-only" role="status">
      <span>{READ_ONLY_COPY[banner.cause] ?? 'This review is read-only.'}</span>
      {onRefresh && banner.cause !== 'terminal' && <ButtonComponent type="button" onClick={onRefresh}>Refresh</ButtonComponent>}
    </div>
  );
}
