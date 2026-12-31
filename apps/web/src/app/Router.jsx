import {
  createBrowserRouter,
  Navigate,
  Outlet,
  useNavigation,
  useLocation,
  useParams,
} from "react-router-dom";
import RoleGuard from "@/components/shared/RoleGuard.jsx";
import Loader from "@/components/shared/Loader.jsx";
import CookieConsent from "@/components/CookieConsent.jsx";
import AppShell from "@/components/layout/AppShell.jsx";
import PublicLayout from "@/components/layout/PublicLayout.jsx";
import EmployerLayout from "@/components/layout/EmployerLayout.jsx";
import AuthLayout from "@/features/auth/components/AuthLayout.jsx";
import AdminLayout from "@/features/admin/components/AdminLayout.jsx";
import {
  ADMIN_PAGES,
  getAccessibleAdminPages,
} from "@/features/admin/adminPages.js";
import PermissionGuard from "@/features/admin/components/shared/PermissionGuard.jsx";
import useAdminPermissions from "@/features/admin/hooks/useAdminPermissions.js";

// Downloads a page only when it is visited
const page = (load, props) => async () => {
  const { default: Page } = await load();
  return { Component: () => <Page {...props} /> };
};

function RootLayout() {
  const navigation = useNavigation();
  return (
    <>
      <Outlet />
      {navigation.state === "loading" && <Loader overlay />}
      <CookieConsent />
    </>
  );
}

function ErrorPage() {
  return (
    <div role="alert" className="mx-auto mt-24 max-w-lg p-8 text-center">
      <p className="mb-4 text-slate-600">Something went wrong.</p>
      <button
        type="button"
        className="underline"
        onClick={() => window.location.reload()}
      >
        Reload page
      </button>
    </div>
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
    return <Loader />;
  }
  const firstAccessiblePage = getAccessibleAdminPages(hasPermission)[0];
  if (firstAccessiblePage) {
    return <Navigate to={firstAccessiblePage.path} replace />;
  }
  return (
    <div
      role="status"
      className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 shadow-sm"
    >
      No access assigned. Contact a Super Admin.
    </div>
  );
}

// Pages used in more than one place
const messages = page(() => import("@/features/messaging/MessagesPage.jsx"));
const verification = page(
  () => import("@/features/verification/pages/VerificationPage.jsx"),
);
const announcements = page(
  () => import("@/features/announcements/pages/AnnouncementsPage.jsx"),
);

const ADMIN_PAGE_LOADERS = {
  overview: () => import("@/features/admin/pages/AdminOverviewPage.jsx"),
  verifications: () => import("@/features/admin/pages/VerificationsPage.jsx"),
  users: () => import("@/features/admin/pages/UsersAndOrgsPage.jsx"),
  taxonomy: () => import("@/features/admin/pages/TaxonomyPage.jsx"),
  ai: () => import("@/features/admin/pages/AiGovernancePage.jsx"),
  "audit-logs": () => import("@/features/admin/pages/AuditLogPage.jsx"),
  admins: () => import("@/features/admin/pages/AdminManagementPage.jsx"),
  announcements: () =>
    import("@/features/announcements/pages/AnnouncementsPage.jsx"),
  testimonials: () =>
    import("@/features/testimonials/pages/AdminTestimonialsPage.jsx"),
};

const adminRoute = ({ routePath, permission }) => ({
  path: routePath,
  lazy: async () => {
    const { default: Page } = await ADMIN_PAGE_LOADERS[routePath]();
    const props = routePath === "announcements" ? { admin: true } : {};
    return {
      Component: () => (
        <PermissionGuard permission={permission} mode="route">
          <Page {...props} />
        </PermissionGuard>
      ),
    };
  },
});

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    HydrateFallback: Loader,
    children: [
      {
        path: "/",
        lazy: page(() => import("@/features/landing/LandingPage.jsx")),
      },
      {
        element: <PublicLayout showFooter={false} />,
        children: [
          {
            path: "/jobs",
            lazy: page(
              () =>
                import("@/features/professional/pages/JobDiscoveryPage.jsx"),
            ),
          },
          {
            path: "/jobs/:id",
            lazy: page(
              () => import("@/features/professional/pages/JobDetailsPage.jsx"),
            ),
          },
        ],
      },
      {
        element: <PublicLayout />,
        children: [
          {
            path: "/terms",
            lazy: page(() => import("@/features/public/pages/TermsPage.jsx")),
          },
          {
            path: "/privacy",
            lazy: page(() => import("@/features/public/pages/PrivacyPage.jsx")),
          },
          {
            path: "/help",
            lazy: page(() => import("@/features/public/pages/HelpPage.jsx")),
          },
        ],
      },
      {
        element: <RoleGuard allowedRoles={["EMPLOYEE", "EMPLOYER", "ADMIN"]} />,
        children: [
          {
            element: <PublicLayout />,
            children: [{ path: "/announcements", lazy: announcements }],
          },
        ],
      },
      { path: "/pro/jobs", element: <RedirectProJobs /> },
      { path: "/pro/jobs/:id", element: <RedirectProJobDetails /> },
      {
        // Shared by both pages, so the card stays put while the forms animate
        element: <AuthLayout />,
        children: [
          {
            path: "/login",
            lazy: page(
              () => import("@/features/auth/components/LoginForm.jsx"),
            ),
          },
          {
            path: "/register",
            lazy: page(
              () => import("@/features/auth/components/RegisterForm.jsx"),
            ),
          },
          {
            path: "/forgot-password",
            lazy: page(
              () => import("@/features/auth/pages/ForgotPasswordPage.jsx"),
            ),
          },
          {
            path: "/reset-password/:token",
            lazy: page(
              () => import("@/features/auth/pages/ResetPasswordPage.jsx"),
            ),
          },
        ],
      },
      {
        element: <RoleGuard allowedRoles={["EMPLOYEE"]} />,
        children: [
          {
            path: "/pro/onboarding",
            lazy: page(
              () =>
                import("@/features/verification/pages/ProOnboardingPage.jsx"),
            ),
          },
          { path: "/pro/messages", lazy: messages },
          {
            path: "/pro",
            element: <AppShell />,
            children: [
              { index: true, element: <Navigate to="dashboard" replace /> },
              {
                path: "dashboard",
                lazy: page(
                  () =>
                    import("@/features/professional/pages/ProDashboardPage.jsx"),
                ),
              },
              {
                path: "profile",
                lazy: page(
                  () => import("@/features/professional/pages/Profile"),
                ),
              },
              { path: "verification", lazy: verification },
              {
                path: "saved",
                lazy: page(
                  () =>
                    import("@/features/professional/pages/SavedJobsPage.jsx"),
                ),
              },
              {
                path: "applications",
                lazy: page(
                  () =>
                    import("@/features/professional/pages/ApplicationsPage.jsx"),
                ),
              },
              {
                path: "preferences",
                lazy: page(
                  () =>
                    import("@/features/professional/pages/PreferenceWizardPage.jsx"),
                ),
              },
              { path: "announcements", lazy: announcements },
            ],
          },
        ],
      },
      {
        element: <RoleGuard allowedRoles={["EMPLOYER"]} />,
        children: [
          {
            path: "/employer/onboarding",
            lazy: page(
              () =>
                import("@/features/verification/pages/EmployerOnboardingPage.jsx"),
            ),
          },
          { path: "/employer/messages", lazy: messages },
          {
            path: "/employer",
            element: <EmployerLayout />,
            children: [
              { index: true, element: <Navigate to="dashboard" replace /> },
              {
                path: "dashboard",
                lazy: page(
                  () =>
                    import("@/features/employer/pages/EmployerDashboardPage.jsx"),
                ),
              },
              {
                path: "jobs",
                lazy: page(
                  () => import("@/features/employer/pages/ActiveJobsPage.jsx"),
                ),
              },
              {
                path: "jobs/new",
                lazy: page(
                  () => import("@/features/employer/pages/PostJobPage.jsx"),
                ),
              },
              {
                path: "jobs/:id/edit",
                lazy: page(
                  () => import("@/features/employer/pages/EditJobPage.jsx"),
                ),
              },
              {
                path: "jobs/:id/applications",
                lazy: page(
                  () =>
                    import("@/features/employer/pages/JobApplicantsPage.jsx"),
                ),
              },
              {
                path: "matches",
                lazy: page(
                  () =>
                    import("@/features/employer/pages/CandidateMatchingPage.jsx"),
                ),
              },
              {
                path: "candidates/:id",
                lazy: page(
                  () =>
                    import("@/features/employer/pages/CandidateProfilePage.jsx"),
                ),
              },
              { path: "verification", lazy: verification },
              {
                path: "profile",
                lazy: page(
                  () =>
                    import("@/features/employer/pages/EmployerProfilePage.jsx"),
                ),
              },
              { path: "announcements", lazy: announcements },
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
              ...ADMIN_PAGES.map(adminRoute),
            ],
          },
        ],
      },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);
