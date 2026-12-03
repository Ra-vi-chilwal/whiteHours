import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import clsx from "clsx";

export type TabItem<T extends string> = { value: T; label: ReactNode; panel: ReactNode };

/** WAI-ARIA tabs with arrow-key, Home and End navigation. */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
  className,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const last = items.length - 1;
    const next = e.key === "ArrowRight" ? (i === last ? 0 : i + 1) : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(items[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div className={className}>
      <div role="tablist" aria-label={label} className="flex border-b border-rule">
        {items.map((item, i) => {
          const selected = item.value === value;
          return (
            <button
              key={item.value}
              ref={(el) => (refs.current[i] = el)}
              role="tab"
              type="button"
              id={`${base}-tab-${item.value}`}
              aria-selected={selected}
              aria-controls={`${base}-panel-${item.value}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.value)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={clsx("-mb-px h-11 rounded-t px-4 text-meta transition-colors", selected ? "skeu-raised font-medium text-ink [box-shadow:inset_0_1px_0_var(--bevel-hi),inset_0_-2px_0_var(--accent)]" : "text-ink-soft hover:text-ink")}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {items.map((item) => (
        <div
          key={item.value}
          role="tabpanel"
          id={`${base}-panel-${item.value}`}
          aria-labelledby={`${base}-tab-${item.value}`}
          hidden={item.value !== value}
          tabIndex={0}
          className="pt-6 focus-visible:outline-offset-4"
        >
          {item.value === value && item.panel}
        </div>
      ))}
    </div>
  );
}
