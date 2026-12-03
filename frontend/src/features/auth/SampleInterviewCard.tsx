import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import clsx from "clsx";
import { Card } from "../../components/ui/Card";
import { IconButton } from "../../components/ui/IconButton";
import { useTypewriter } from "./useTypewriter";

const EXAMPLES = [
  {
    company: "Stripe",
    marker: "Q2 · Rate limiting · 04:12",
    question: "Stripe lets each API key make 100 requests per second. Design the limiter.",
    answer: "I'd keep a counter per key in Redis with a 1-second window, and reject with a 429 once it passes 100…",
    followup: "What happens when your Redis node goes down?",
    source: "Stripe engineering blog — “Scaling your API with rate limiters”",
  },
  {
    company: "Netflix",
    marker: "Q1 · Caching · 07:45",
    question: "Netflix builds a personalised home page for 230M members. Design the cache in front of it.",
    answer: "I'd run a replicated cache in each region and write through on profile changes, so reads never cross an ocean…",
    followup: "A region comes back after failover with a cold cache. How do you avoid a thundering herd?",
    source: "Netflix tech blog — “Caching for a global Netflix”",
  },
  {
    company: "Discord",
    marker: "Q3 · Message storage · 12:30",
    question: "Discord stores trillions of messages. Keep reads of a busy channel under 50 ms.",
    answer: "Partition by channel_id plus a 10-day time bucket, so one loud channel can't grow an unbounded partition…",
    followup: "A server with 2M members pins a message. Where does that read traffic land?",
    source: "Discord blog — “How Discord stores trillions of messages”",
  },
  {
    company: "Uber",
    marker: "Q2 · Geo-sharding · 09:03",
    question: "Uber has 2 seconds to find drivers near a rider. Design the index that finds them.",
    answer: "Bucket driver pings into H3 cells at resolution 9 and shard by cell id, then search the ring around the rider…",
    followup: "Airport cells get 40x the traffic of their neighbours. What breaks first?",
    source: "Uber engineering blog — “H3: Uber's hexagonal hierarchical spatial index”",
  },
];

const CYCLE_MS = 6000;

/** A real-looking moment from an interview. Cycles every 6s; static with reduced motion. */
export function SampleInterviewCard() {
  const reduceMotion = useReducedMotion() ?? false;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);

  const cycling = !reduceMotion && !paused && !hovered;

  useEffect(() => {
    if (!cycling) return;
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % EXAMPLES.length), CYCLE_MS);
    return () => window.clearTimeout(id);
  }, [index, cycling]);

  const example = EXAMPLES[index];
  const typed = useTypewriter(example.answer, !reduceMotion);

  return (
    <figure
      aria-label="Sample moment from a mock interview"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHovered(false)}
    >
      <Card className="p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <p className="label-mono">{example.marker}</p>
          <div className="flex items-center gap-1">
            {EXAMPLES.map((ex, i) => (
              <button
                key={ex.company}
                type="button"
                aria-label={`Show the ${ex.company} example`}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
                className={clsx(
                  "h-6 w-6 rounded font-mono text-[11px] transition-colors duration-150",
                  i === index ? "text-ink shadow-pressed" : "text-ink-faint-text hover:text-ink",
                )}
              >
                {i + 1}
              </button>
            ))}
            {!reduceMotion && (
              <IconButton aria-label={paused ? "Resume examples" : "Pause examples"} onClick={() => setPaused((p) => !p)}>
                {paused ? (
                  <Play aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" />
                ) : (
                  <Pause aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" />
                )}
              </IconButton>
            )}
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={index}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <p className="mt-5 font-serif text-h3 text-ink">{example.question}</p>

            <p className="mt-5 min-h-[3.1em] border-l border-rule pl-4 text-small text-ink-soft">
              <span className="sr-only">{example.answer}</span>
              <span aria-hidden="true" className="caret">
                {typed}
              </span>
            </p>

            <p className="mt-5 text-small text-accent">Follow-up → {example.followup}</p>

            <figcaption className="mt-6 border-t border-rule pt-4 font-mono text-[11px] text-ink-faint-text">
              Source: {example.source}
            </figcaption>
          </motion.div>
        </AnimatePresence>
      </Card>
    </figure>
  );
}
