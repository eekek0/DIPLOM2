import type { ReactNode } from 'react';
import { Navigate, createBrowserRouter } from 'react-router-dom';
import type { AppRole } from '../auth/AuthContext';
import { useAuth } from '../auth/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { AdminAuditPage } from '../pages/AdminAuditPage';
import { AdminUsersPage } from '../pages/AdminUsersPage';
import { AlbumDetailsPage } from '../pages/AlbumDetailsPage';
import { AlbumsPage } from '../pages/AlbumsPage';
import { DonationDetailsPage } from '../pages/DonationDetailsPage';
import { DonationsPage } from '../pages/DonationsPage';
import { EventDetailsPage } from '../pages/EventDetailsPage';
import { EventsPage } from '../pages/EventsPage';
import { LeaderAlbumsPage } from '../pages/LeaderAlbumsPage';
import { LeaderDonationsPage } from '../pages/LeaderDonationsPage';
import { LeaderEventsPage } from '../pages/LeaderEventsPage';
import { LeaderNewsPage } from '../pages/LeaderNewsPage';
import { NewsPage } from '../pages/NewsPage';
import { ProfilePage } from '../pages/ProfilePage';
import { ReportsPage } from '../pages/ReportsPage';
import { StatisticsPage } from '../pages/StatisticsPage';
import { VolunteersPage } from '../pages/VolunteersPage';
import { DocumentationPage } from '../pages/DocumentationPage';
import { FeedbackPage } from '../pages/FeedbackPage';
import { MassMediaPage } from '../pages/MassMediaPage';
import { UsefulLinksPage } from '../pages/UsefulLinksPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';

function withLayout(element: ReactNode) {
  return <AppLayout>{element}</AppLayout>;
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireRoles({ children, allowed }: { children: ReactNode; allowed: AppRole[] }) {
  const { isAuthenticated, hasAnyRole } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!hasAnyRole(...allowed)) return <Navigate to="/events" replace />;
  return <>{children}</>;
}

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/events" replace /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/events', element: withLayout(<EventsPage />) },
  { path: '/events/:id', element: withLayout(<EventDetailsPage />) },
  { path: '/albums', element: withLayout(<AlbumsPage />) },
  { path: '/albums/:id', element: withLayout(<AlbumDetailsPage />) },
  { path: '/news', element: withLayout(<NewsPage />) },
  { path: '/donations', element: withLayout(<DonationsPage />) },
  { path: '/donations/:id', element: withLayout(<DonationDetailsPage />) },
  { path: '/volunteers', element: withLayout(<VolunteersPage />) },
  { path: '/links', element: withLayout(<UsefulLinksPage />) },
  { path: '/media', element: withLayout(<MassMediaPage />) },
  { path: '/feedback', element: withLayout(<FeedbackPage />) },
  { path: '/documentation', element: withLayout(<DocumentationPage />) },
  { path: '/me', element: withLayout(<RequireAuth><ProfilePage /></RequireAuth>) },
  { path: '/me/profile', element: withLayout(<RequireAuth><ProfilePage /></RequireAuth>) },
  {
    path: '/leader/events',
    element: withLayout(<RequireRoles allowed={['VolunteerLeader', 'Administrator']}><LeaderEventsPage /></RequireRoles>),
  },
  {
    path: '/leader/news',
    element: withLayout(<RequireRoles allowed={['VolunteerLeader', 'Administrator']}><LeaderNewsPage /></RequireRoles>),
  },
  {
    path: '/leader/donations',
    element: withLayout(<RequireRoles allowed={['VolunteerLeader', 'Administrator']}><LeaderDonationsPage /></RequireRoles>),
  },
  {
    path: '/leader/albums',
    element: withLayout(<RequireRoles allowed={['VolunteerLeader', 'Administrator']}><LeaderAlbumsPage /></RequireRoles>),
  },
  {
    path: '/reports',
    element: withLayout(<RequireRoles allowed={['VolunteerLeader', 'AcademicSupervisor', 'Administrator']}><ReportsPage /></RequireRoles>),
  },
  {
    path: '/statistics',
    element: withLayout(<RequireRoles allowed={['VolunteerLeader', 'AcademicSupervisor', 'Administrator']}><StatisticsPage /></RequireRoles>),
  },
  { path: '/admin/users', element: withLayout(<RequireRoles allowed={['Administrator']}><AdminUsersPage /></RequireRoles>) },
  { path: '/admin/audit', element: withLayout(<RequireRoles allowed={['Administrator']}><AdminAuditPage /></RequireRoles>) },
]);
