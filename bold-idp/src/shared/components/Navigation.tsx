import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { guardAnchorClick } from '@/shared/navigation/unsavedNavigationGuard';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useStore } from 'react-redux';
import type { RootState } from '@/store';
import { releaseReviewLock } from '@/features/review-workspace/api/reviewApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearAuthenticatedUser } from '@/store/authSlice';
import { clearActiveTenant } from '@/store/tenantSlice';
import { signOut } from '@/services/auth.service';
import { canAccess } from '@/app/access/roleAccess';
import { ProfileMenu } from './ProfileMenu';
import { subscribeToDocumentRepositoryChanges } from '@/services/document.service';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getReviewQueue } from '@/features/review-workspace/api/reviewApi';
import { assignedToMeQuery } from '@/features/review-workspace/queries/assignedToMe.queries';
import { ReferenceIcon } from '@/shared/reference/ReferenceVisuals';
import { getSeenVersion, isAssignmentSeen, subscribeSeenAssignments } from '@/features/review-workspace/assignment/seenAssignments';

const REVIEW_PATH = /^\/(reviews?(\/|$)|documents\/[^/]+\/review(\/|$))/;

/**
 * Which top-level tab owns a path. Detail pages live outside the list routes, so the parent tab must stay
 * selected: every /review/* and /reviews/* page (queue, workspace, workbench, approvals) and a document's
 * /documents/:id/review belong to Review; all other /documents/* pages belong to Documents.
 */
export function getActiveSection(pathname: string) {
  const inReviews = REVIEW_PATH.test(pathname);
  return { inReviews, inDocuments: pathname.startsWith('/documents/') && !inReviews };
}

type IconName = Parameters<typeof ReferenceIcon>[0]['name'];

function NavItem({ enabled, to, icon, label }: { enabled: boolean; to: string; icon: IconName; label: string }) {
  if (!enabled) return null;
  return (
    <NavLink className="nav" to={to}>
      <ReferenceIcon name={icon} />
      {label}
    </NavLink>
  );
}

type NavigationProps = {
  /** Tablet and mobile only: whether the menu opened from the hamburger button is showing. */
  open?: boolean;
  onClose?: () => void;
};

export function Navigation({ open = false, onClose }: NavigationProps) {
  const dispatch = useAppDispatch();
  const reduxStore = useStore();
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.auth.user);
  const can = (section: Parameters<typeof canAccess>[1]) => canAccess(user, section);
  const showReview = can('review');
  const [signingOut, setSigningOut] = useState(false);
  const [, setRefreshToken] = useState(0);
  const { pathname } = useLocation();
  const { inDocuments, inReviews } = getActiveSection(pathname);

  const queryClient = useQueryClient();
  const closeButton = useRef<HTMLButtonElement | null>(null);

  // Tablet and mobile menu: focus moves to its Close button when it opens, and Escape closes it.
  useEffect(() => {
    if (!open || !onClose) return undefined;
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => subscribeToDocumentRepositoryChanges(() => {
    setRefreshToken((value) => value + 1);
    // LiveDocumentUpdates reloads the queue and its counts on this same event; other review data reloads when next opened.
    void queryClient.invalidateQueries({ queryKey: ['reviews'], refetchType: 'none' });
  }), [queryClient]);

  // Actionable workload = Needs Review + In Review assigned to me (real queue data, not mock).
  // Same query keys as the queue chips so both stay in sync after claim/assign/approve.
  const countOpts = { staleTime: 0, refetchOnMount: 'always' as const, refetchInterval: 60_000, retry: false, enabled: showReview };
  const needsReviewQuery = useQuery({
    queryKey: ['reviewQueue', 'count', 'NeedsReview'],
    queryFn: async ({ signal }) => (await getReviewQueue({ page: 1, pageSize: 1, status: ['NeedsReview'] }, signal)).data.totalCount,
    ...countOpts,
  });
  // Open reviews assigned to me: the ones I have not opened yet are "new", and the In Review ones count as workload.
  const assignedQuery = useQuery({ ...assignedToMeQuery, ...countOpts });
  // Asked for separately only when that list is too long to count from, or failed.
  const countOnServer = assignedQuery.isError || assignedQuery.data?.inReview === null;
  const myInReviewQuery = useQuery({
    queryKey: ['reviewQueue', 'count', 'MyInReview'],
    queryFn: async ({ signal }) => (await getReviewQueue({ page: 1, pageSize: 1, status: ['InReview'], assignedTo: 'me' }, signal)).data.totalCount,
    ...countOpts,
    enabled: showReview && countOnServer,
  });
  const myInReview = countOnServer ? myInReviewQuery.data : assignedQuery.data?.inReview;
  const reviewCount = needsReviewQuery.data != null && myInReview != null
    ? needsReviewQuery.data + myInReview
    : undefined;
  useSyncExternalStore(subscribeSeenAssignments, getSeenVersion);
  const newAssigned = (assignedQuery.data?.ids ?? []).filter((id) => !isAssignmentSeen(user?.userId, id)).length;

  const handleSignOut = async () => {
    setSigningOut(true);
    // Release an open review lock (reason logout) while the token is still valid.
    const openSession = (reduxStore.getState() as RootState).reviewSession;
    const openReviewId = openSession?.reviewId;
    const openLock = openSession?.lock;
    if (openReviewId && openLock?.isOwnedByCaller) {
      await releaseReviewLock(openReviewId, { sessionId: openLock.sessionId, reason: 'logout' }).catch(() => undefined);
    }
    await signOut();
    queryClient.clear();
    dispatch(clearAuthenticatedUser());
    dispatch(clearActiveTenant());
    navigate(AppRoutes.login, { replace: true });
  };

  return (
    <nav
      id="main-navigation"
      className={open ? 'side side--open' : 'side'}
      aria-label="Main"
      onClickCapture={guardAnchorClick}
      onClick={(event) => {
        // Choosing a link in the mobile menu closes it.
        if ((event.target as HTMLElement).closest('a')) onClose?.();
      }}
    >
      {onClose ? (
        <button type="button" ref={closeButton} className="side__close" aria-label="Close navigation menu" onClick={onClose}>
          <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      ) : null}
      <div className="logo">
        <b>B</b>
        <div>
          <span>Bold IDP</span>
          <small>Intelligent Document Processing</small>
        </div>
      </div>

      <p className="side__label">Work</p>
      <NavLink className="nav" to={AppRoutes.dashboard} end>
        <ReferenceIcon name="home" />
        Home
      </NavLink>
      <NavLink className={({ isActive }) => (isActive || inDocuments ? 'nav active' : 'nav')} aria-current={inDocuments ? 'page' : undefined} to={AppRoutes.documentsRepository}>
        <ReferenceIcon name="docs" />
        Documents
      </NavLink>
      {showReview ? (
        <NavLink className={({ isActive }) => (isActive || inReviews ? 'nav active' : 'nav')} aria-current={inReviews ? 'page' : undefined} to={AppRoutes.reviewsQueue}>
          <ReferenceIcon name="review" />
          Review
          {reviewCount != null ? <span className="n">{reviewCount}</span> : null}
          {newAssigned > 0 ? <span className="nav-badge--new" title={`${newAssigned} newly assigned to you`}>{newAssigned} new</span> : null}
        </NavLink>
      ) : null}

      {can('integrations') ? <p className="side__label">Connect</p> : null}
      <NavItem enabled={can('integrations')} to={AppRoutes.integrations} icon="plug" label="Integrations" />

      {can('monitor') || can('analytics') || can('admin') ? <p className="side__label">Operate</p> : null}
      <NavItem enabled={can('analytics')} to={AppRoutes.analytics} icon="analytics" label="Analytics" />
      <NavItem enabled={can('admin')} to={AppRoutes.admin} icon="admin" label="Administration" />

      <div className="sp" />
      {user ? <ProfileMenu user={user} signingOut={signingOut} onSignOut={() => { void handleSignOut(); }} /> : null}
    </nav>
  );
}
