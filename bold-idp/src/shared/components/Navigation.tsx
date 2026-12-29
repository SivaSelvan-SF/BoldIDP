import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearAuthenticatedUser } from '@/store/authSlice';
import { clearMockSession } from '@/services/auth.service';
import { mockUser } from '@/services/mockData';
import { subscribeToDocumentRepositoryChanges } from '@/services/document.service';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getReviewQueue } from '@/features/review-workspace/api/reviewApi';
import { ReferenceIcon } from '@/shared/reference/ReferenceVisuals';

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

export function Navigation() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => (state as { auth: { user: { userName: string; role?: string } | null } }).auth.user);
  const [role, setRole] = useState(user?.role ?? 'TenantAdmin');
  const [, setRefreshToken] = useState(0);
  const { pathname } = useLocation();
  const { inDocuments, inReviews } = getActiveSection(pathname);

  const queryClient = useQueryClient();

  useEffect(() => subscribeToDocumentRepositoryChanges(() => {
    setRefreshToken((value) => value + 1);
    void queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
    void queryClient.invalidateQueries({ queryKey: ['reviews'] });
  }), [queryClient]);

  // Actionable workload = Needs Review + In Review assigned to me (real queue data, not mock).
  // Same query keys as the queue chips so both stay in sync after claim/assign/approve.
  const countOpts = { staleTime: 0, refetchOnMount: 'always' as const, refetchInterval: 60_000, retry: false };
  const needsReviewQuery = useQuery({
    queryKey: ['reviewQueue', 'count', 'NeedsReview'],
    queryFn: async ({ signal }) => (await getReviewQueue({ page: 1, pageSize: 1, status: ['NeedsReview'] }, signal)).data.totalCount,
    ...countOpts,
  });
  const myInReviewQuery = useQuery({
    queryKey: ['reviewQueue', 'count', 'MyInReview'],
    queryFn: async ({ signal }) => (await getReviewQueue({ page: 1, pageSize: 1, status: ['InReview'], assignedTo: 'me' }, signal)).data.totalCount,
    ...countOpts,
  });
  const reviewCount = needsReviewQuery.data != null && myInReviewQuery.data != null
    ? needsReviewQuery.data + myInReviewQuery.data
    : undefined;

  const handleLogout = () => {
    clearMockSession();
    dispatch(clearAuthenticatedUser());
  };

  return (
    <nav className="side" aria-label="Main">
      <div className="logo">
        <b>B</b>
        <div>
          <span>Bold IDP</span>
          <small>Intelligent Document Processing</small>
        </div>
      </div>

      <h6>Work</h6>
      <NavLink className="nav" to={AppRoutes.dashboard} end>
        <ReferenceIcon name="home" />
        Home
      </NavLink>
      <NavLink className={({ isActive }) => (isActive || inDocuments ? 'nav active' : 'nav')} aria-current={inDocuments ? 'page' : undefined} to={AppRoutes.documentsRepository}>
        <ReferenceIcon name="docs" />
        Documents
      </NavLink>
      <NavLink className={({ isActive }) => (isActive || inReviews ? 'nav active' : 'nav')} aria-current={inReviews ? 'page' : undefined} to={AppRoutes.reviewsQueue}>
        <ReferenceIcon name="review" />
        Review
        {reviewCount != null ? <span className="n">{reviewCount}</span> : null}
      </NavLink>

      <h6>Connect</h6>
      <NavLink className="nav" to={AppRoutes.integrations}>
        <ReferenceIcon name="plug" />
        Integrations
      </NavLink>

      <h6>Operate</h6>
      <NavLink className="nav" to={AppRoutes.monitor}>
        <ReferenceIcon name="monitor" />
        Monitor
      </NavLink>
      <NavLink className="nav" to={AppRoutes.analytics}>
        <ReferenceIcon name="analytics" />
        Analytics
      </NavLink>
      <NavLink className="nav" to={AppRoutes.admin}>
        <ReferenceIcon name="admin" />
        Administration
      </NavLink>

      <div className="sp" />
      <div className="who">
        <div className="who-line">
          <label htmlFor="roleSel">Viewing as</label>
          <span className="who-user">{user?.userName ?? mockUser.userName}</span>
        </div>
        <select id="roleSel" value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="TenantAdmin">Tenant Administrator</option>
          <option value="SchemaDesigner">Schema Designer</option>
          <option value="DocumentProcessor">Document Processor</option>
          <option value="ManualReviewOperator">Manual Review Operator</option>
          <option value="ProcessingSupervisor">Processing Supervisor</option>
        </select>
        <Link to={AppRoutes.login} onClick={handleLogout} style={{ display: 'none' }}>Logout</Link>
      </div>
    </nav>
  );
}
