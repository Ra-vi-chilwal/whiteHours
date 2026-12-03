import type { ReactNode } from "react";
import clsx from "clsx";

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
}

/**
 * Native radios styled as a joined segmented control. The browser owns arrow-key
 * behaviour and screen-reader semantics.
 */
export function SegmentedControl<T extends string>({
  name,
  legend,
  hideLegend = false,
  options,
  value,
  onChange,
  size = "md",
}: {
  name: string;
  legend: string;
  hideLegend?: boolean;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={clsx("label-mono mb-2", hideLegend && "sr-only")}>{legend}</legend>
      <div className="skeu-well inline-flex rounded border border-rule p-1">
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={clsx(
                "relative inline-flex cursor-pointer select-none items-center gap-1.5 rounded-[5px] border px-3 transition-[color,background,box-shadow] duration-150",
                "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-ink",
                size === "sm" ? "h-7 text-meta" : "h-9 text-small",
                checked ? "skeu-raised font-medium text-ink [text-shadow:var(--emboss-text)]" : "border-transparent text-ink-soft hover:text-ink",
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
