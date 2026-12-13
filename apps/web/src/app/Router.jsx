// src/app/Router.jsx
import { createBrowserRouter, Navigate } from "react-router-dom";
import RoleGuard from "@/components/shared/RoleGuard.jsx";
import AppShell from "@/components/layout/AppShell.jsx";
import AuthLayout from "@/features/auth/components/AuthLayout.jsx";
import LandingPage from "@/features/landing/LandingPage.jsx";
import LoginForm from "@/features/auth/components/LoginForm.jsx";
import RegisterForm from "@/features/auth/components/RegisterForm.jsx";
import ProDashboardPage from "@/features/professional/pages/ProDashboardPage.jsx";
import PreferenceWizardPage from "@/features/professional/pages/PreferenceWizardPage.jsx";

// Placeholder for sidebar pages that aren't built yet
const comingSoon = (title) => (
  <h1 className="text-xl font-bold text-[#142D4E]">{title} (coming soon)</h1>
);

export const router = createBrowserRouter([
  {
    path: "/",
    element: <LandingPage />,
  },
  {
    // Shared by both pages, so the card stays put while the forms animate
    element: <AuthLayout />,
    children: [
      { path: "/login", element: <LoginForm /> },
      { path: "/register", element: <RegisterForm /> },
    ],
  },
  {
    element: <RoleGuard allowedRoles={["EMPLOYEE"]} />,
    children: [
      {
        path: "/pro",
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="dashboard" replace /> },
          { path: "dashboard", element: <ProDashboardPage /> },
          { path: "jobs", element: comingSoon("Find Jobs") },
          { path: "saved", element: comingSoon("Saved Jobs") },
          { path: "applications", element: comingSoon("Applications") },
          { path: "messages", element: comingSoon("Messages") },
          { path: "preferences", element: <PreferenceWizardPage /> },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
]);
