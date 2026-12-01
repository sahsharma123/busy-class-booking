import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getAuth } from '../utils/auth';

export default function ProtectedRoute() {
  const location = useLocation();
  return getAuth()?.token ? <Outlet /> : <Navigate to="/login" replace state={{ from: location }} />;
}
