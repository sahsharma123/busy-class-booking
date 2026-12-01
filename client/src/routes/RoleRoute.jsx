import { Navigate, Outlet } from 'react-router-dom';
import { getAuth } from '../utils/auth';

export default function RoleRoute({ allowedRoles }) {
  return allowedRoles.includes(getAuth()?.user?.role)
    ? <Outlet />
    : <Navigate to="/dashboard" replace />;
}
