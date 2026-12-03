import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Providers } from "./app/providers";
import { USE_MOCKS } from "./lib/api";
import { initTheme } from "./features/settings/useSettings";
import "./styles/globals.css";

initTheme();

const RELOAD_FLAG = "ipc.msw-reloaded";

async function enableMocks() {
  if (!USE_MOCKS) return;
  if (!("serviceWorker" in navigator)) {
    console.error("[mocks] This browser has no service workers (private window?). Requests will hit the real API.");
    return;
  }

  const { worker } = await import("./mocks/browser");
  await worker.start({ onUnhandledRequest: "bypass" });

  // A hard reload (Ctrl+Shift+R) skips service workers for that page load, so MSW
  // registers but can't intercept anything. One normal reload fixes it.
  if (!navigator.serviceWorker.controller) {
    let alreadyTried = false;
    try {
      alreadyTried = sessionStorage.getItem(RELOAD_FLAG) === "1";
      sessionStorage.setItem(RELOAD_FLAG, "1");
    } catch {
      /* storage blocked: fall through to the warning */
    }
    if (!alreadyTried) {
      window.location.reload();
      return new Promise<never>(() => {}); // don't render; the page is reloading
    }
    console.error(
      "[mocks] The mock service worker isn't controlling this page. In DevTools > Application > Service workers, untick 'Bypass for network', then reload.",
    );
  } else {
    try {
      sessionStorage.removeItem(RELOAD_FLAG);
    } catch {
      /* ignore */
    }
  }
}

enableMocks().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Providers />
    </StrictMode>,
  );
});
