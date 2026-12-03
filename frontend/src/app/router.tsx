import { createBrowserRouter } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { RequireAuth } from "../features/auth/RequireAuth";
import { LoginPage } from "../features/auth/LoginPage";
import { SignupPage } from "../features/auth/SignupPage";
import { StyleguidePage } from "../features/styleguide/StyleguidePage";
import { NotFoundPage } from "../features/placeholder/NotFoundPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { AskPage } from "../features/ask/AskPage";
import { SetupPage } from "../features/interview/SetupPage";
import { LivePage } from "../features/interview/LivePage";
import { ReportPage } from "../features/report/ReportPage";
import { HistoryPage } from "../features/history/HistoryPage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { EvalsPage } from "../features/evals/EvalsPage";

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  { path: "/signup", element: <SignupPage /> },
  { path: "/styleguide", element: <StyleguidePage /> },
  {
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { path: "/", element: <DashboardPage /> },
      { path: "/ask", element: <AskPage /> },
      { path: "/interview/new", element: <SetupPage /> },
      { path: "/interview/:id", element: <LivePage /> },
      { path: "/interview/:id/report", element: <ReportPage /> },
      { path: "/history", element: <HistoryPage /> },
      { path: "/evals", element: <EvalsPage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
