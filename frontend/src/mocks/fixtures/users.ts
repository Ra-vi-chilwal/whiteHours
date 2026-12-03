import type { User } from "../../lib/types";

/** Mock-mode sign-in. Shown on the login page when VITE_USE_MOCKS=true. */
export const DEMO_EMAIL = "ravindar@example.com";
export const DEMO_PASSWORD = "practise-2026";

export const users: User[] = [{ id: "u_7f3a", name: "Ravindar", email: DEMO_EMAIL, level: "senior" }];

/**
 * Emails that trigger specific failures, so every state can be reviewed by hand:
 *  - anything @outage.test  → 503 from the server
 *  - taken@example.com      → signup conflict
 */
export const OUTAGE_DOMAIN = "@outage.test";
export const TAKEN_EMAIL = "taken@example.com";
