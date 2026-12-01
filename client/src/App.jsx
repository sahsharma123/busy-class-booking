import { Navigate, Route, Routes } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import ClassesPage from './pages/ClassesPage';
import PlaceholderPage from './pages/PlaceholderPage';
import ProtectedRoute from './routes/ProtectedRoute';
import RoleRoute from './routes/RoleRoute';

const placeholders = {
  classes: ['Classes', 'Create and manage the reusable class catalogue.'],
  sessions: ['Sessions', 'Manage one-off and recurring studio sessions.'],
  members: ['Members', 'Manage members and membership details.'],
  bookings: ['Bookings', 'Review bookings, capacity, and waitlists.'],
  attendance: ['Attendance', 'Mark attendance and review session outcomes.'],
  alerts: ['Alerts', 'Review membership expiry alerts and studio notices.'],
};

function App() {
  return <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<DashboardLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/sessions" element={<PlaceholderPage title={placeholders.sessions[0]} description={placeholders.sessions[1]} />} />
        <Route path="/attendance" element={<PlaceholderPage title={placeholders.attendance[0]} description={placeholders.attendance[1]} />} />
        <Route element={<RoleRoute allowedRoles={['STAFF']} />}>
          <Route path="/classes" element={<ClassesPage />} />
          {['members', 'bookings', 'alerts'].map((path) => <Route key={path} path={`/${path}`} element={<PlaceholderPage title={placeholders[path][0]} description={placeholders[path][1]} />} />)}
        </Route>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/dashboard" replace />} />
  </Routes>;
}

export default App;
