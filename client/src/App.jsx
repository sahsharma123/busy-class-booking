import { Navigate, Route, Routes } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import ClassesPage from './pages/ClassesPage';
import SessionsPage from './pages/SessionsPage';
import MembersPage from './pages/MembersPage';
import BookingsPage from './pages/BookingsPage';
import AttendancePage from './pages/AttendancePage';
import AlertsPage from './pages/AlertsPage';
import InstructorsPage from './pages/InstructorsPage';
import ProtectedRoute from './routes/ProtectedRoute';
import RoleRoute from './routes/RoleRoute';

function App() {
  return <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<DashboardLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/sessions" element={<SessionsPage />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route element={<RoleRoute allowedRoles={['STAFF']} />}>
          <Route path="/classes" element={<ClassesPage />} />
          <Route path="/members" element={<MembersPage />} />
          <Route path="/bookings" element={<BookingsPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/instructors" element={<InstructorsPage />} />
        </Route>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/dashboard" replace />} />
  </Routes>;
}

export default App;
