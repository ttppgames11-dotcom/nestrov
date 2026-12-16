import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AdminRoute from './components/AdminRoute';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import DashboardPage from './pages/DashboardPage';
import FollowUpsPage from './pages/FollowUpsPage';
import LeadDetailsPage from './pages/LeadDetailsPage';
import LeadFormPage from './pages/LeadFormPage';
import LeadImportPage from './pages/LeadImportPage';
import LeadsListPage from './pages/LeadsListPage';
import LoginPage from './pages/LoginPage';
import StatusesPage from './pages/StatusesPage';
import UsersPage from './pages/UsersPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/follow-ups" element={<FollowUpsPage />} />

              <Route path="/leads" element={<LeadsListPage />} />
              <Route path="/leads/new" element={<LeadFormPage />} />

              <Route element={<AdminRoute />}>
                <Route path="/leads/import" element={<LeadImportPage />} />
                <Route path="/users" element={<UsersPage />} />
                <Route path="/statuses" element={<StatusesPage />} />
              </Route>

              <Route path="/leads/:id" element={<LeadDetailsPage />} />
              <Route path="/leads/:id/edit" element={<LeadFormPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
