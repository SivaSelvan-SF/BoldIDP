import { Navigate, Route, Routes } from 'react-router-dom';
import { AppRoutes } from './RouteConstants';
import { ProtectedRoute } from '@/app/guards/ProtectedRoute';
import { MainLayout } from '@/app/layouts/MainLayout';
import { AuthLayout } from '@/app/layouts/AuthLayout';
import { DashboardLayout } from '@/app/layouts/DashboardLayout';
import { ManagementLayout } from '@/app/layouts/ManagementLayout';
import { WorkbenchLayout } from '@/app/layouts/WorkbenchLayout';
import { LoginPage } from '@/modules/authentication/pages/LoginPage';
import { SessionExpiredPage } from '@/modules/authentication/pages/SessionExpiredPage';
import { DashboardPage } from '@/modules/dashboard/pages/DashboardPage';
import { DocumentInboxPageV2 as DocumentRepositoryPage } from '@/features/document-inbox/pages/DocumentInboxPageV2';
import { UploadPage } from '@/modules/upload/pages/UploadPage';
import { ProcessingStatusPage } from '@/modules/processing/pages/ProcessingStatusPage';
import { OcrViewerPage } from '@/modules/ocr/pages/OcrViewerPage';
import { ClassificationViewerPage } from '@/modules/classification/pages/ClassificationViewerPage';
import { ExtractionViewerPage } from '@/modules/extraction/pages/ExtractionViewerPage';
import { ReviewWorkbenchPage } from '@/modules/review/pages/ReviewWorkbenchPage';
import { ReviewWorkspacePage } from '@/features/review-workspace/pages/ReviewWorkspacePage';
import { ReviewQueuePage } from '@/features/review-workspace/pages/ReviewQueuePage';
import { EnterpriseReviewWorkspacePage } from '@/features/review-workspace/pages/EnterpriseReviewWorkspacePage';
import { ValidationResultPage } from '@/modules/validation/pages/ValidationResultPage';
import { WorkflowApprovalPage } from '@/modules/approvals/pages/WorkflowApprovalPage';
import { DocumentStatusPage } from '@/modules/document-repository/pages/DocumentStatusPage';
import { AnalyticsPage } from '@/modules/analytics/pages/AnalyticsPage';
import { IntegrationsPage } from '@/modules/integrations/pages/IntegrationsPage';
import { DeliveriesPage } from '@/modules/integrations/deliveries/DeliveriesPage';
import { EXPORTS_ENABLED } from '@/features/review-workspace/fieldReview/exportsFlag';
import { MonitorPage } from '@/modules/monitor/pages/MonitorPage';
import { AdminPage } from '@/modules/admin/pages/AdminPage';
import { NotFoundPage } from '@/shared/components/NotFoundPage';
import { UnauthorizedPage } from '@/shared/components/UnauthorizedPage';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';
import { DocumentWorkspacePage } from '@/modules/document-repository/pages/DocumentWorkspacePage';
import { SchemaCatalogPage, SchemaManagementGuard, SchemaPackageWorkspacePage } from '@/features/schema-management';

export function AppRoutesView() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path={AppRoutes.login} element={<LoginPage />} />
        <Route path={AppRoutes.forgotPassword} element={<PlaceholderPage title="Forgot password" description="Password recovery is reserved for the foundation shell." />} />
        <Route path={AppRoutes.resetPassword} element={<PlaceholderPage title="Reset password" description="Password reset is reserved for the foundation shell." />} />
        <Route path={AppRoutes.sessionExpired} element={<SessionExpiredPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route element={<DashboardLayout />}>
            <Route index element={<Navigate to={AppRoutes.dashboard} replace />} />
            <Route path={AppRoutes.dashboard} element={<DashboardPage />} />
            <Route path={AppRoutes.analytics} element={<AnalyticsPage />} />
          </Route>

          <Route element={<ManagementLayout />}>
            <Route path={AppRoutes.upload} element={<Navigate to={AppRoutes.documentsUpload} replace />} />
            <Route path={AppRoutes.processingStatus} element={<Navigate to={AppRoutes.reviewQueue} replace />} />
            <Route path={AppRoutes.ocrViewer} element={<Navigate to={AppRoutes.processingOcr} replace />} />
            <Route path={AppRoutes.extractionViewer} element={<Navigate to={AppRoutes.processingExtraction} replace />} />
            <Route path={AppRoutes.documentsUpload} element={<UploadPage />} />
            <Route path={AppRoutes.documentsRepository} element={<DocumentRepositoryPage />} />
            <Route path={AppRoutes.documentWorkspace} element={<DocumentWorkspacePage />} />
            <Route path={AppRoutes.documentViewer} element={<DocumentWorkspacePage />} />
            <Route path={AppRoutes.documentStatus} element={<DocumentStatusPage />} />
            <Route path={AppRoutes.documentExtraction} element={<ExtractionViewerPage />} />
            <Route path={AppRoutes.documentReview} element={<ReviewWorkspacePage />} />
            <Route path={AppRoutes.documentAudit} element={<PlaceholderPage title="Audit" description="Audit is reserved for the next workflow work package." />} />
            <Route path={AppRoutes.integrations} element={<IntegrationsPage />} />
            <Route path={AppRoutes.integrationsDeliveries} element={EXPORTS_ENABLED ? <DeliveriesPage /> : <Navigate to={AppRoutes.integrations} replace />} />
            <Route path={AppRoutes.monitor} element={<MonitorPage />} />
            <Route path={AppRoutes.admin} element={<AdminPage />} />
            <Route element={<SchemaManagementGuard />}>
              <Route path={AppRoutes.adminSchemas} element={<SchemaCatalogPage />} />
              <Route path={AppRoutes.adminSchemaPackage} element={<SchemaPackageWorkspacePage />} />
            </Route>
            <Route path={AppRoutes.adminUsers} element={<PlaceholderPage title="User Management" description="User administration is available from the administration screen." />} />
            <Route path={AppRoutes.adminRoles} element={<PlaceholderPage title="Role Management" description="Role administration is available from the administration screen." />} />
            <Route path={AppRoutes.adminOrganizations} element={<PlaceholderPage title="Organizations" description="Organization administration is available from the administration screen." />} />
            <Route path={AppRoutes.adminAudit} element={<PlaceholderPage title="Audit" description="Audit reporting is available from the administration screen." />} />
            <Route path={AppRoutes.adminSettings} element={<PlaceholderPage title="Settings" description="Application settings are available from the administration screen." />} />
          </Route>

          <Route element={<WorkbenchLayout />}>
            <Route path={AppRoutes.processingOcr} element={<OcrViewerPage />} />
            <Route path={AppRoutes.processingClassification} element={<Navigate to={AppRoutes.documentsRepository} replace />} />
            <Route path={AppRoutes.processingClassificationDocument} element={<ClassificationViewerPage />} />
            <Route path={AppRoutes.documentClassification} element={<ClassificationViewerPage />} />
            <Route path={AppRoutes.processingValidation} element={<ValidationResultPage />} />
            <Route path={AppRoutes.processingExtraction} element={<ExtractionViewerPage />} />
            <Route path={AppRoutes.processingExtractionDocument} element={<ExtractionViewerPage />} />
            <Route path={AppRoutes.reviewQueue} element={<ProcessingStatusPage />} />
            <Route path={AppRoutes.reviewsQueue} element={<ReviewQueuePage />} />
            <Route path={AppRoutes.reviewsWorkspace} element={<EnterpriseReviewWorkspacePage />} />
            <Route path={AppRoutes.reviewWorkbench} element={<ReviewWorkbenchPage />} />
            <Route path={AppRoutes.reviewWorkbenchDocument} element={<ReviewWorkbenchPage />} />
            <Route path={AppRoutes.reviewApprovals} element={<WorkflowApprovalPage />} />
            <Route path={AppRoutes.unauthorized} element={<UnauthorizedPage />} />
          </Route>
        </Route>
      </Route>

      <Route path={AppRoutes.notFound} element={<NotFoundPage />} />
      <Route path={AppRoutes.serverError} element={<PlaceholderPage title="Server error" description="Server error handling is reserved for later phase implementation." />} />
      <Route path="*" element={<Navigate to={AppRoutes.notFound} replace />} />
    </Routes>
  );
}
