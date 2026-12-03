import { forwardRef, useId } from "react";
import { Search, X } from "lucide-react";
import clsx from "clsx";
import { IconButton } from "./IconButton";
import { Kbd } from "./Kbd";
import { controlClass } from "./Field";

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  shortcut?: string;
}

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { value, onChange, label, placeholder, shortcut },
  ref,
) {
  const id = useId();
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search aria-hidden="true" strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
      <input
        ref={ref}
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.preventDefault();
            onChange("");
          }
        }}
        placeholder={placeholder}
        autoComplete="off"
        className={clsx(controlClass, "h-10 border-rule pl-9 pr-12 [&::-webkit-search-cancel-button]:hidden")}
      />
      <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center">
        {value ? (
          <IconButton aria-label="Clear search" onClick={() => onChange("")}>
            <X aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
          </IconButton>
        ) : (
          shortcut && (
            <span className="pr-1.5" aria-hidden="true">
              <Kbd>{shortcut}</Kbd>
            </span>
          )
        )}
      </div>
    </div>
  );
});
