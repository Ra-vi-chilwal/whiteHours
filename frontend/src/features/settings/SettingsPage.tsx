import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Input, Select } from "../../components/ui/Field";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { Skeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/Toast";
import { api, ApiError } from "../../lib/api";
import { speak, speechSynthesisSupported, useVoices } from "../../lib/speech";
import type { User } from "../../lib/types";
import { FormError } from "../auth/AuthPieces";
import { useAuth } from "../auth/useAuth";
import { useSettings, type SttEngine, type Theme } from "./useSettings";

function Row({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4 border-t border-rule py-8 lg:grid-cols-12 lg:gap-8">
      <div className="lg:col-span-4">
        <h2 className="font-serif text-h3">{title}</h2>
        {note && <p className="mt-2 max-w-[36ch] text-meta text-ink-faint-text">{note}</p>}
      </div>
      <div className="grid max-w-reading gap-5 lg:col-span-8">{children}</div>
    </div>
  );
}

export function SettingsPage() {
  const settings = useSettings();
  const voices = useVoices();

  return (
    <div>
      <PageHeader label="Settings" title="Settings">
        Saved in this browser as you change them.
      </PageHeader>

      <Row title="Theme" note="System follows your operating system's light or dark setting.">
        <SegmentedControl<Theme>
          name="theme"
          legend="Theme"
          hideLegend
          value={settings.theme}
          onChange={(theme) => settings.update({ theme })}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
            { value: "system", label: "System" },
          ]}
        />
      </Row>

      <Row title="Voice" note="Used when the interviewer reads questions aloud in voice mode.">
        {!speechSynthesisSupported() ? (
          <p className="text-small text-ink-soft">This browser can't speak text aloud. Voice mode will show questions as text only.</p>
        ) : (
          <>
            <Select label="Interviewer voice" value={settings.voiceName} onChange={(e) => settings.update({ voiceName: e.target.value })} hint={voices.length ? `${voices.length} English voices on this device.` : undefined}>
              <option value="">Browser default</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </Select>
            <div>
              <label htmlFor="rate" className="flex justify-between text-meta font-medium">
                Speech rate <span className="font-mono font-normal text-ink-soft">{settings.rate.toFixed(1)}x</span>
              </label>
              <div className="mt-2 flex items-center gap-4">
                <input
                  id="rate"
                  type="range"
                  min={0.7}
                  max={1.5}
                  step={0.1}
                  value={settings.rate}
                  onChange={(e) => settings.update({ rate: Number(e.target.value) })}
                  className="h-1 flex-1 cursor-pointer accent-[var(--accent)]"
                />
                <Button
                  size="sm"
                  onClick={() => speak("Stripe lets each API key make 100 requests per second. Design the limiter.", { voiceName: settings.voiceName, rate: settings.rate })}
                >
                  <Play aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" />
                  Preview
                </Button>
              </div>
            </div>
          </>
        )}
        <SegmentedControl<SttEngine>
          name="stt"
          legend="Speech to text"
          value={settings.stt}
          onChange={(stt) => settings.update({ stt })}
          options={[
            { value: "browser", label: "Browser" },
            { value: "whisper", label: "Whisper" },
          ]}
        />
        <p className="-mt-3 text-meta text-ink-faint-text">
          {settings.stt === "browser" ? "Fast and free, Chrome and Edge only." : "More accurate, works in every browser, sends audio to the server."}
        </p>
      </Row>

      <Row title="Interviews">
        <SegmentedControl
          name="default-length"
          legend="Default length"
          value={String(settings.defaultLength)}
          onChange={(v) => settings.update({ defaultLength: Number(v) })}
          options={[3, 4, 5].map((n) => ({ value: String(n), label: `${n} questions` }))}
        />
      </Row>

      <AccountRow />
    </div>
  );
}

function AccountRow() {
  const user = useAuth((s) => s.user);
  const { setUser, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
    }
  }, [user]);

  const save = useMutation({
    mutationFn: () => api<User>("/me", { method: "PUT", body: { name: name.trim(), email: email.trim() } }),
    onSuccess: (u) => {
      setUser(u);
      qc.setQueryData(["me"], u);
      toast("Account details saved.");
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Couldn't save. Try again."),
  });

  const remove = useMutation({
    mutationFn: () => api("/me", { method: "DELETE" }),
    onSuccess: () => {
      signOut();
      qc.clear();
      navigate("/signup", { replace: true });
    },
  });

  const dirty = !!user && (name.trim() !== user.name || email.trim() !== user.email);

  return (
    <Row title="Account">
      {!user ? (
        <div aria-busy="true" className="grid gap-5">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      ) : (
        <form
          className="grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            if (!name.trim()) return setError("Enter your name.");
            save.mutate();
          }}
        >
          <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          <FormError message={error} />
          <div>
            <Button type="submit" disabled={!dirty} loading={save.isPending} loadingText="Saving…">
              Save changes
            </Button>
          </div>
        </form>
      )}

      <div className="mt-4 border-t border-rule pt-6">
        <h3 className="text-small font-medium">Delete account</h3>
        <p className="mt-1 text-meta text-ink-soft">Removes your interviews, reports and recordings. This can't be undone.</p>
        <Button className="mt-4 border-weak text-weak hover:bg-sunk" onClick={() => setConfirm(true)}>
          Delete account
        </Button>
      </div>

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete your account?"
        footer={
          <>
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
            <Button className="border-weak text-weak" loading={remove.isPending} loadingText="Deleting…" onClick={() => remove.mutate()}>
              Delete account
            </Button>
          </>
        }
      >
        <p className="text-small text-ink-soft">
          All {user ? <span className="font-mono">{user.email}</span> : "your"} interviews and reports will be removed straight away.
        </p>
      </Dialog>
    </Row>
  );
}
