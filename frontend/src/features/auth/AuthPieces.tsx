import { AlertTriangle, Github } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { useToast } from "../../components/ui/Toast";
import { API_URL, isMocked } from "../../lib/api";
import { DEMO_EMAIL, DEMO_PASSWORD, OUTAGE_DOMAIN } from "../../mocks/fixtures/users";

/** Lucide has no Google mark; a serif "G" keeps it monochrome and on-brand. */
function GoogleMark() {
  return (
    <span aria-hidden="true" className="w-4 text-center font-serif text-[17px] font-semibold leading-none">
      G
    </span>
  );
}

export function OAuthButtons() {
  const toast = useToast();
  const start = (provider: "github" | "google", name: string) => {
    if (isMocked("/auth/oauth")) {
      toast(`${name} sign-in needs the real backend. Use email while mocks are on.`);
      return;
    }
    window.location.assign(`${API_URL}/auth/oauth/${provider}`);
  };

  return (
    <div className="grid gap-3">
      <Button className="w-full" onClick={() => start("github", "GitHub")}>
        <Github aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
        Continue with GitHub
      </Button>
      <Button className="w-full" onClick={() => start("google", "Google")}>
        <GoogleMark />
        Continue with Google
      </Button>
    </div>
  );
}

export function TextDivider({ children }: { children: string }) {
  return (
    <div className="my-6 flex items-center gap-3 text-meta text-ink-faint-text">
      <span aria-hidden="true" className="h-px flex-1 bg-rule" />
      {children}
      <span aria-hidden="true" className="h-px flex-1 bg-rule" />
    </div>
  );
}

/** Server or network failure that isn't tied to one field. */
export function FormError({ message }: { message: string | null }) {
  return (
    <div role="alert" aria-live="assertive">
      {message && (
        <p className="flex gap-2.5 rounded border border-weak bg-raised px-3 py-2.5 text-meta text-weak">
          <AlertTriangle aria-hidden="true" strokeWidth={1.5} className="mt-0.5 h-4 w-4 shrink-0" />
          {message}
        </p>
      )}
    </div>
  );
}

export function PrivacyNote() {
  return <p className="mt-6 text-meta text-ink-faint-text">Your answers stay private. We only use them to score you.</p>;
}

/** Margin note so reviewers can reach every state without reading the handlers. */
export function MockModeNote({ withCredentials = true, extra }: { withCredentials?: boolean; extra?: string }) {
  // Demo credentials only mean something when login itself is mocked.
  if (!isMocked("/auth/login")) return null;
  return (
    <aside aria-label="Mock mode" className="mt-6 border-l border-rule pl-4 font-mono text-[11px] leading-5 text-ink-faint-text">
      <p>Mock API is on.</p>
      {withCredentials && (
        <p>
          {DEMO_EMAIL} / {DEMO_PASSWORD}
        </p>
      )}
      <p>Any {OUTAGE_DOMAIN} email shows the server error.</p>
      {extra && <p>{extra}</p>}
    </aside>
  );
}
