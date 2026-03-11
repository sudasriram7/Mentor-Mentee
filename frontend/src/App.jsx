import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import AdminLayout from './layouts/AdminLayout';
import MentorLayout from './layouts/MentorLayout';

// Admin Pages
import CyclesPage from './pages/admin/CyclesPage';
import UploadPage from './pages/admin/UploadPage';
import AllocationPage from './pages/admin/AllocationPage';
import AnalyticsPage from './pages/admin/AnalyticsPage';
import ReportsPage from './pages/admin/ReportsPage';
import AuditPage from './pages/admin/AuditPage';

// Mentor Pages
import MentorHome from './pages/mentor/MentorHome';
import ReviewPage from './pages/mentor/ReviewPage';
import ReviewHistory from './pages/mentor/ReviewHistory';

function ProtectedRoute({ children, role }) {
  const { user, token } = useAuth();
  if (!token || !user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin/cycles' : '/mentor'} replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<RootRedirect />} />

          {/* Admin Routes */}
          <Route path="/admin" element={
            <ProtectedRoute role="ADMIN"><AdminLayout /></ProtectedRoute>
          }>
            <Route index element={<Navigate to="/admin/cycles" replace />} />
            <Route path="cycles" element={<CyclesPage />} />
            <Route path="upload" element={<UploadPage />} />
            <Route path="allocation" element={<AllocationPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="audit" element={<AuditPage />} />
          </Route>

          {/* Mentor Routes */}
          <Route path="/mentor" element={
            <ProtectedRoute role="MENTOR"><MentorLayout /></ProtectedRoute>
          }>
            <Route index element={<MentorHome />} />
            <Route path="review/:studentId" element={<ReviewPage />} />
            <Route path="history/:studentId" element={<ReviewHistory />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

function RootRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'ADMIN' ? '/admin/cycles' : '/mentor'} replace />;
}
