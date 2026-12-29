import { Outlet } from 'react-router-dom';
import { UnauthorizedPage } from '@/shared/components/UnauthorizedPage';
import { useAppSelector } from '@/store/hooks';

const AUTHORIZED_ROLES = new Set(['TenantAdmin', 'SchemaDesigner']);

export function hasSchemaManagementAccess(role?: string | null) {
  return role != null && AUTHORIZED_ROLES.has(role);
}

export function SchemaManagementGuard() {
  const role = useAppSelector((state) => state.auth.user?.role);

  if (!hasSchemaManagementAccess(role)) {
    return <UnauthorizedPage />;
  }

  return <Outlet />;
}
