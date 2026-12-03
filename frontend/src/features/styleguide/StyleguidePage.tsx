import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, Inbox, Keyboard, Mic, RotateCcw } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input, PasswordInput, Select, Textarea } from "../../components/ui/Field";
import { IconButton } from "../../components/ui/IconButton";
import { Kbd } from "../../components/ui/Kbd";
import { Notice } from "../../components/ui/Notice";
import { SearchField } from "../../components/ui/SearchField";
import { SectionLabel } from "../../components/ui/SectionLabel";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { Skeleton } from "../../components/ui/Skeleton";
import { Chip, Tag } from "../../components/ui/Tag";
import { useToast } from "../../components/ui/Toast";
import { applyTheme } from "../settings/useSettings";

const SWATCHES = [
  { token: "--paper", hex: "#F2EDE2", use: "Page background, under grain + grid" },
  { token: "--paper-raised", hex: "#FBF8F1", use: "Cards (raised paper), input wells" },
  { token: "--paper-sunk", hex: "#E8E2D4", use: "Recessed wells, skeletons" },
  { token: "--rule", hex: "#D8D0BF", use: "Borders, dividers" },
  { token: "--ink", hex: "#1B1A17", use: "Text · 14.9:1" },
  { token: "--ink-soft", hex: "#57544D", use: "Secondary text · 6.5:1" },
  { token: "--ink-faint-text", hex: "#6A675F", use: "Small hints, timestamps · 4.8:1" },
  { token: "--ink-faint", hex: "#8E8B83", use: "Icons, rules only · 2.9:1, not for text" },
  { token: "--accent", hex: "#C2410C", use: "Primary button lettering + rim, focus ring, live mic" },
  { token: "--good", hex: "#2F6B3F", use: "Scores only" },
  { token: "--ok", hex: "#8A5F0E", use: "Scores only" },
  { token: "--weak", hex: "#A1322B", use: "Scores, field errors" },
];

const TYPE = [
  { name: "h1 · Fraunces 40", className: "font-serif text-h1", sample: "Design the rate limiter" },
  { name: "h2 · Fraunces 28", className: "font-serif text-h2", sample: "Stripe lets each API key make 100 requests per second." },
  { name: "h3 · Fraunces 21", className: "font-serif text-h3", sample: "What happens when Redis goes down?" },
  { name: "body · Plex Sans 17", className: "text-body", sample: "I'd keep a counter per key with a 1-second window and return 429 past the limit." },
  { name: "small · Plex Sans 15", className: "text-small text-ink-soft", sample: "Sign in to continue your practice." },
  { name: "meta · JetBrains Mono 13", className: "font-mono text-meta", sample: "Correctness 4/5 · Depth 2/5 · 04:12" },
];

function Section({ index, title, note, children }: { index: number; title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`sg-${index}`} className="grid gap-6 border-t border-rule py-12 lg:grid-cols-12 lg:gap-8">
      <div className="lg:col-span-3">
        <SectionLabel index={index} as="h2" id={`sg-${index}`}>
          {title}
        </SectionLabel>
        {note && <p className="mt-3 max-w-[32ch] text-meta text-ink-faint-text">{note}</p>}
      </div>
      <div className="min-w-0 lg:col-span-9">{children}</div>
    </section>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

export function StyleguidePage() {
  const toast = useToast();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mode, setMode] = useState<"text" | "voice">("text");
  const [level, setLevel] = useState<"junior" | "mid" | "senior">("senior");
  const [topics, setTopics] = useState<string[]>(["Rate limiting"]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    return () => applyTheme(); // restore the saved theme on the way out
  }, [theme]);

  const toggleTopic = (t: string) => setTopics((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  return (
    <main className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="label-mono">Whiteboard Hour · v0.1</p>
          <h1 className="mt-4 text-h2 sm:text-h1">Styleguide</h1>
          <p className="mt-3 max-w-reading text-small text-ink-soft">
            Every shared component in one place. If something here looks wrong, it looks wrong everywhere.
          </p>
        </div>
        <SegmentedControl
          name="theme"
          legend="Theme"
          size="sm"
          value={theme}
          onChange={setTheme}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
      </div>

      <div className="mt-12">
        <Section index={1} title="Colour" note="One accent. It appears on the primary button, active states and the live mic, nowhere else.">
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {SWATCHES.map((s) => (
              <li key={s.token} className="flex items-center gap-4 border-b border-rule py-3">
                <span aria-hidden="true" className="h-9 w-9 shrink-0 rounded border border-rule" style={{ background: `var(${s.token})` }} />
                <div className="min-w-0">
                  <p className="font-mono text-meta text-ink">
                    {s.token} <span className="text-ink-faint-text">{s.hex}</span>
                  </p>
                  <p className="text-meta text-ink-soft">{s.use}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section index={2} title="Type" note="Fraunces for headings, IBM Plex Sans for reading, JetBrains Mono for anything you could grep.">
          <dl className="grid gap-6">
            {TYPE.map((t) => (
              <div key={t.name} className="grid gap-1 sm:grid-cols-[180px_1fr] sm:gap-6">
                <dt className="font-mono text-[11px] text-ink-faint-text sm:pt-1.5">{t.name}</dt>
                <dd className={t.className}>{t.sample}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section index={3} title="Buttons" note="Loading replaces the label and disables the button. No spinners.">
          <div className="grid gap-4">
            <Row>
              <Button variant="primary">Start interview</Button>
              <Button>Save draft</Button>
              <Button variant="ghost">End interview</Button>
            </Row>
            <Row>
              <Button variant="primary" loading loadingText="Signing in…">
                Sign in
              </Button>
              <Button disabled>Next question</Button>
              <Button size="sm">Practise this</Button>
              <IconButton aria-label="Retry">
                <RotateCcw aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
              </IconButton>
            </Row>
          </div>
        </Section>

        <Section index={4} title="Fields" note="Hint or error under the field, never both. Errors use --weak and plain words.">
          <div className="grid max-w-reading gap-5">
            <Input label="Email" placeholder="you@company.com" hint="We'll only use it to sign you in." />
            <Input label="Email" defaultValue="ravindar@exmple" error="That doesn't look like an email address." />
            <PasswordInput label="Password" defaultValue="practise-2026" />
            <Select label="What level are you preparing for?" optional defaultValue="senior">
              <option value="mid">Mid</option>
              <option value="senior">Senior</option>
              <option value="staff">Staff</option>
            </Select>
            <Textarea
              label="Your answer"
              placeholder="Start with the requirements you're assuming."
              hint={
                <>
                  <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> to submit
                </>
              }
            />
            <SearchField label="Search past interviews" placeholder="Search by topic or company" value={search} onChange={setSearch} shortcut="/" />
          </div>
        </Section>

        <Section index={5} title="Selection">
          <div className="grid gap-8">
            <Row>
              <SegmentedControl
                name="mode"
                legend="Mode"
                value={mode}
                onChange={setMode}
                options={[
                  { value: "text", label: <><Keyboard aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" /> Text</> },
                  { value: "voice", label: <><Mic aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" /> Voice</> },
                ]}
              />
              <SegmentedControl
                name="level"
                legend="Level"
                value={level}
                onChange={setLevel}
                options={[
                  { value: "junior", label: "Junior" },
                  { value: "mid", label: "Mid" },
                  { value: "senior", label: "Senior" },
                ]}
              />
            </Row>
            <div>
              <p className="label-mono mb-2">Topics · pick up to 3</p>
              <Row>
                {["Rate limiting", "Caching", "Sharding", "Queues", "Consistency"].map((t) => (
                  <Chip key={t} selected={topics.includes(t)} onClick={() => toggleTopic(t)} disabled={!topics.includes(t) && topics.length >= 3}>
                    {t}
                  </Chip>
                ))}
              </Row>
            </div>
            <Row>
              <Tag mono>Stripe</Tag>
              <Tag mono>Netflix</Tag>
              <Tag>Message storage</Tag>
            </Row>
          </div>
        </Section>

        <Section index={6} title="States" note="Every screen has loading, empty, error and filled. Skeletons match the shape of the real content.">
          <div className="grid gap-8 lg:grid-cols-2">
            <Card className="p-6">
              <p className="label-mono mb-4">Loading</p>
              <Skeleton className="h-3 w-32" />
              <Skeleton className="mt-4 h-6 w-full" />
              <Skeleton className="mt-2 h-6 w-4/5" />
              <Skeleton className="mt-6 h-3 w-2/3" />
            </Card>
            <Card className="p-6">
              <p className="label-mono mb-4">Filled</p>
              <p className="font-mono text-meta text-ink-soft">Q2 · Rate limiting · 04:12</p>
              <p className="mt-3 font-serif text-h3">Stripe lets each API key make 100 requests per second.</p>
              <p className="mt-4 font-mono text-meta">Correctness 4/5 · Depth 2/5 · Communication 3/5</p>
            </Card>
            <Notice icon={Inbox} title="No interviews yet" action={<Button variant="primary">Start interview</Button>}>
              Your first one takes about 20 minutes.
            </Notice>
            <Notice
              icon={AlertTriangle}
              title="Couldn't load your report"
              action={
                <Button>
                  <RotateCcw aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" /> Retry
                </Button>
              }
            >
              GET /interview/3f9a/report timed out after 10s. Your answers are saved.
            </Notice>
          </div>
          <div className="mt-8">
            <Button onClick={() => toast("Draft saved at 04:12.")}>Show a toast</Button>
          </div>
        </Section>

        <Section index={7} title="Details">
          <div className="grid gap-6">
            <Row>
              <span className="text-small text-ink-soft">
                <Kbd>⌘</Kbd> + <Kbd>Enter</Kbd> to submit
              </span>
              <span className="text-small text-ink-soft">
                <Kbd>Space</Kbd> starts the mic
              </span>
              <span className="text-small text-ink-soft">
                <Kbd>Esc</Kbd> closes panels
              </span>
            </Row>
            <SectionLabel index={2}>Topics</SectionLabel>
            <p className="max-w-[40ch] border-l border-rule pl-4 text-meta text-ink-faint-text">
              Margin note: interviewers at senior level expect a capacity estimate in the first 10 minutes.
            </p>
            <p className="font-mono text-h3 tabular-nums">04:12</p>
          </div>
        </Section>
      </div>
    </main>
  );
}
