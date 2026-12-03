import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { ToastProvider } from "../components/ui/Toast";
import { ApiError } from "../lib/api";
import { AuthGate } from "../features/auth/AuthGate";
import { router } from "./router";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Don't retry auth or client errors; do retry flaky network once.
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 1,
    },
  },
});

export function Providers() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* "user" follows prefers-reduced-motion for every Framer animation. */}
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <AuthGate>
            <RouterProvider router={router} />
          </AuthGate>
        </ToastProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
