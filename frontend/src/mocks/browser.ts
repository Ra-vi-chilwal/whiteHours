import { http, passthrough } from "msw";
import { setupWorker } from "msw/browser";
import { API_URL, LIVE_ROUTES } from "../lib/api";
import { handlers } from "./handlers";

// Live routes go first so they win over the mock handlers for the same path.
const live = LIVE_ROUTES.flatMap((prefix) => [
  http.all(`${API_URL}${prefix}`, () => passthrough()),
  http.all(`${API_URL}${prefix}/*`, () => passthrough()),
]);

if (LIVE_ROUTES.length) console.info(`[mocks] Real API for: ${LIVE_ROUTES.join(", ")}. Everything else is mocked.`);

export const worker = setupWorker(...live, ...handlers);
