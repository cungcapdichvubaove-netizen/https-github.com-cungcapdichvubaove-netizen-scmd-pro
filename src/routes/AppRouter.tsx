import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { SecurityDashboard } from '../apps/security/interfaces/SecurityDashboard';
import AdminDashboardPage from '../pages/AdminDashboard';
import DashboardPage from '../pages/Dashboard';
import LoginPage from '../pages/Login';
import { TrialRegistration } from '../apps/tenants/interfaces/TrialRegistration';
import { LandingPage } from '../components/LandingPage';
import { WorkspaceFinder } from '../apps/tenants/interfaces/WorkspaceFinder';
import { NewsPage } from '../components/NewsPage';
import { NewsDetail } from '../components/NewsDetail';
import { ProtectedRoute } from './ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import { TaskManager } from '../apps/tasks/TaskManager';

export default function AppRouter() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const LogoutButton = () => (
    <button 
      onClick={() => { logout(); navigate('/'); }} 
      className="absolute top-4 right-4 z-50 px-3 py-1 bg-red-500/20 text-red-500 text-[10px] font-bold rounded-full"
    >
      Đăng xuất
    </button>
  );

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage 
        onLogin={() => navigate('/workspace')} 
        onTrial={() => navigate('/register')}
        onNews={() => navigate('/news')}
      />} />
      
      <Route path="/workspace" element={<WorkspaceFinder 
        onFind={(subdomain) => navigate(`/login?tenant=${subdomain}`)}
        onBack={() => navigate('/')}
      />} />

      <Route path="/login" element={<LoginPage />} />

      <Route path="/register" element={<TrialRegistration 
        onBack={() => navigate('/')}
        onSuccess={(subdomain) => navigate(`/login?tenant=${subdomain}`)}
      />} />

      <Route path="/news" element={<NewsPage 
        onBack={() => navigate('/')}
        onArticleClick={(slug) => navigate(`/news/${slug}`)}
      />} />
      
      <Route path="/news/:slug" element={<NewsDetail 
        onBack={() => navigate('/news')}
      />} />

      {/* Global Admin Flow */}
      <Route path="/super-admin/login" element={<LoginPage />} />

      {/* Protected Routes - Platform Admin */}
      <Route path="/super-admin/*" element={
        <ProtectedRoute allowedRoles={['super-admin']}>
          <div className="h-screen overflow-hidden relative">
            <LogoutButton />
            <Routes>
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="*" element={<Navigate to="dashboard" replace />} />
            </Routes>
          </div>
        </ProtectedRoute>
      } />

      {/* Protected Routes - Tenant Admin */}
      <Route path="/admin/*" element={
        <ProtectedRoute allowedRoles={['tenant-admin']}>
          <div className="h-screen overflow-hidden relative">
            <LogoutButton />
            <Routes>
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="tasks" element={<TaskManager />} />
              <Route path="*" element={<Navigate to="dashboard" replace />} />
            </Routes>
          </div>
        </ProtectedRoute>
      } />

      {/* Protected Routes - Guard / Staff */}
      <Route path="/guard/*" element={
        <ProtectedRoute allowedRoles={['guard']}>
          <div className="max-w-md mx-auto h-screen shadow-2xl overflow-hidden bg-slate-900 relative">
            <LogoutButton />
            <Routes>
              <Route path="app" element={<SecurityDashboard />} />
              <Route path="*" element={<Navigate to="app" replace />} />
            </Routes>
          </div>
        </ProtectedRoute>
      } />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
