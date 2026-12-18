import {
  createBrowserRouter,
  Navigate,
  Outlet,
  useLocation,
  useParams,
} from "react-router-dom";
import RoleGuard from "@/components/shared/RoleGuard.jsx";
import CookieConsent from "@/components/CookieConsent.jsx";
import AppShell from "@/components/layout/AppShell.jsx";
import PublicLayout from "@/components/layout/PublicLayout.jsx";
import AuthLayout from "@/features/auth/components/AuthLayout.jsx";
import LandingPage from "@/features/landing/LandingPage.jsx";
import LoginForm from "@/features/auth/components/LoginForm.jsx";
import RegisterForm from "@/features/auth/components/RegisterForm.jsx";
import ForgotPasswordPage from "@/features/auth/pages/ForgotPasswordPage.jsx";
import ResetPasswordPage from "@/features/auth/pages/ResetPasswordPage.jsx";
import TermsPage from "@/features/public/pages/TermsPage.jsx";
import PrivacyPage from "@/features/public/pages/PrivacyPage.jsx";
import HelpPage from "@/features/public/pages/HelpPage.jsx";
import ProDashboardPage from "@/features/professional/pages/ProDashboardPage.jsx";
import JobDiscoveryPage from "@/features/professional/pages/JobDiscoveryPage.jsx";
import JobDetailsPage from "@/features/professional/pages/JobDetailsPage.jsx";
import SavedJobsPage from "@/features/professional/pages/SavedJobsPage.jsx";
import ApplicationsPage from "@/features/professional/pages/ApplicationsPage.jsx";
import PreferenceWizardPage from "@/features/professional/pages/PreferenceWizardPage.jsx";
import ProProfile from "@/features/professional/pages/Profile";
import EmployerLayout from "@/components/layout/EmployerLayout.jsx";
import EmployerDashboardPage from "@/features/employer/pages/EmployerDashboardPage.jsx";
import ActiveJobsPage from "@/features/employer/pages/ActiveJobsPage.jsx";
import JobApplicantsPage from "@/features/employer/pages/JobApplicantsPage.jsx";
import PostJobPage from "@/features/employer/pages/PostJobPage.jsx";
import EditJobPage from "@/features/employer/pages/EditJobPage.jsx";
import CandidateMatchingPage from "@/features/employer/pages/CandidateMatchingPage.jsx";
import CandidateProfilePage from "@/features/employer/pages/CandidateProfilePage.jsx";
import EmployerProfilePage from "@/features/employer/pages/EmployerProfilePage.jsx";
import MessagesPage from "@/features/messaging/MessagesPage.jsx";
import VerificationPage from "@/features/verification/pages/VerificationPage.jsx";
import ProOnboardingPage from "@/features/verification/pages/ProOnboardingPage.jsx";
import EmployerOnboardingPage from "@/features/verification/pages/EmployerOnboardingPage.jsx";
import AdminLayout from "@/features/admin/components/AdminLayout.jsx";
import { getVisibleAdminNavLinks } from "@/features/admin/components/AdminSidebar.jsx";
import PermissionGuard from "@/features/admin/components/shared/PermissionGuard.jsx";
import useAdminPermissions from "@/features/admin/hooks/useAdminPermissions.js";
import AdminOverviewPage from "@/features/admin/pages/AdminOverviewPage.jsx";
import VerificationsPage from "@/features/admin/pages/VerificationsPage.jsx";
import UsersAndOrgsPage from "@/features/admin/pages/UsersAndOrgsPage.jsx";
import AiGovernancePage from "@/features/admin/pages/AiGovernancePage.jsx";
import TaxonomyPage from "@/features/admin/pages/TaxonomyPage.jsx";
import AuditLogPage from "@/features/admin/pages/AuditLogPage.jsx";
import AdminManagementPage from "@/features/admin/pages/AdminManagementPage.jsx";

function RootLayout() {
  return (
    <>
      <Outlet />
      <CookieConsent />
    </>
  );
}

function RedirectProJobs() {
  const { search } = useLocation();
  return <Navigate to={`/jobs${search}`} replace />;
}

function RedirectProJobDetails() {
  const { id } = useParams();
  const { search } = useLocation();
  return <Navigate to={`/jobs/${id}${search}`} replace />;
}

function AdminIndexRedirect() {
  const { loaded, loading, hasPermission } = useAdminPermissions();
  if (!loaded || loading) {
    return null;
  }
  if (hasPermission("overview:read")) {
    return <Navigate to="/admin/overview" replace />;
  }
  const firstVisible = getVisibleAdminNavLinks(hasPermission)[0];
  if (firstVisible) {
    return <Navigate to={firstVisible.to} replace />;
  }
  return (
    <PermissionGuard permission="overview:read" mode="route">
      <AdminOverviewPage />
    </PermissionGuard>
  );
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        path: "/",
        element: <LandingPage />,
      },
      {
        element: <PublicLayout showFooter={false} />,
        children: [
          { path: "/jobs", element: <JobDiscoveryPage /> },
          { path: "/jobs/:id", element: <JobDetailsPage /> },
        ],
      },
      {
        element: <PublicLayout />,
        children: [
          { path: "/terms", element: <TermsPage /> },
          { path: "/privacy", element: <PrivacyPage /> },
          { path: "/help", element: <HelpPage /> },
        ],
      },
      { path: "/pro/jobs", element: <RedirectProJobs /> },
      { path: "/pro/jobs/:id", element: <RedirectProJobDetails /> },
      {
        // Shared by both pages, so the card stays put while the forms animate
        element: <AuthLayout />,
        children: [
          { path: "/login", element: <LoginForm /> },
          { path: "/register", element: <RegisterForm /> },
          { path: "/forgot-password", element: <ForgotPasswordPage /> },
          { path: "/reset-password/:token", element: <ResetPasswordPage /> },
        ],
      },
      {
        element: <RoleGuard allowedRoles={["EMPLOYEE"]} />,
        children: [
          { path: "/pro/onboarding", element: <ProOnboardingPage /> },
          { path: "/pro/messages", element: <MessagesPage /> },
          {
            path: "/pro",
            element: <AppShell />,
            children: [
              { index: true, element: <Navigate to="dashboard" replace /> },
              { path: "dashboard", element: <ProDashboardPage /> },
              { path: "profile", element: <ProProfile /> },
              { path: "verification", element: <VerificationPage /> },
              { path: "saved", element: <SavedJobsPage /> },
              { path: "applications", element: <ApplicationsPage /> },
              { path: "preferences", element: <PreferenceWizardPage /> },
            ],
          },
        ],
      },
      {
        element: <RoleGuard allowedRoles={["EMPLOYER"]} />,
        children: [
          { path: "/employer/onboarding", element: <EmployerOnboardingPage /> },
          { path: "/employer/messages", element: <MessagesPage /> },
          {
            path: "/employer",
            element: <EmployerLayout />,
            children: [
              { index: true, element: <Navigate to="dashboard" replace /> },
              { path: "dashboard", element: <EmployerDashboardPage /> },
              { path: "jobs", element: <ActiveJobsPage /> },
              { path: "jobs/new", element: <PostJobPage /> },
              { path: "jobs/:id/edit", element: <EditJobPage /> },
              { path: "jobs/:id/applications", element: <JobApplicantsPage /> },
              { path: "matches", element: <CandidateMatchingPage /> },
              { path: "candidates/:id", element: <CandidateProfilePage /> },
              { path: "verification", element: <VerificationPage /> },
              { path: "profile", element: <EmployerProfilePage /> },
            ],
          },
        ],
      },
      {
        element: <RoleGuard allowedRoles={["ADMIN"]} />,
        children: [
          {
            path: "/admin",
            element: <AdminLayout />,
            children: [
              { index: true, element: <AdminIndexRedirect /> },
              {
                path: "overview",
                element: (
                  <PermissionGuard permission="overview:read" mode="route">
                    <AdminOverviewPage />
                  </PermissionGuard>
                ),
              },
              {
                path: "verifications",
                element: (
                  <PermissionGuard permission="verifications:read" mode="route">
                    <VerificationsPage />
                  </PermissionGuard>
                ),
              },
              {
                path: "users",
                element: (
                  <PermissionGuard permission="users:read" mode="route">
                    <UsersAndOrgsPage />
                  </PermissionGuard>
                ),
              },
              {
                path: "taxonomy",
                element: (
                  <PermissionGuard permission="taxonomy:manage" mode="route">
                    <TaxonomyPage />
                  </PermissionGuard>
                ),
              },
              {
                path: "ai",
                element: (
                  <PermissionGuard permission="ai:read" mode="route">
                    <AiGovernancePage />
                  </PermissionGuard>
                ),
              },
              {
                path: "audit-logs",
                element: (
                  <PermissionGuard permission="audit:read" mode="route">
                    <AuditLogPage />
                  </PermissionGuard>
                ),
              },
              {
                path: "admins",
                element: (
                  <PermissionGuard permission="roles:manage" mode="route">
                    <AdminManagementPage />
                  </PermissionGuard>
                ),
              },
            ],
          },
        ],
      },
      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
