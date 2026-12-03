import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import clsx from "clsx";
import { Eye, EyeOff } from "lucide-react";
import { IconButton } from "./IconButton";

export const controlClass =
  "skeu-well w-full rounded border px-3 text-small text-ink placeholder:text-ink-faint-text transition-[border-color,box-shadow] duration-150 hover:border-ink-faint focus-visible:border-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/20 aria-[invalid=true]:border-weak disabled:bg-sunk disabled:text-ink-faint-text";

interface FieldShellProps {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  labelAside?: ReactNode;
  optional?: boolean;
  children: ReactNode;
}

/** Label, control, then a hint or an error — never both. */
function FieldShell({ id, label, hint, error, labelAside, optional, children }: FieldShellProps) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-meta font-medium text-ink">
          {label}
          {optional && <span className="ml-1.5 font-normal text-ink-faint-text">optional</span>}
        </label>
        {labelAside}
      </div>
      {children}
      {error ? (
        <p id={`${id}-msg`} className="mt-1.5 text-meta text-weak">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-msg`} className="mt-1.5 text-meta text-ink-faint-text">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

type Common = { label: string; hint?: ReactNode; error?: string; labelAside?: ReactNode; optional?: boolean };

function a11y(id: string, error?: string, hint?: ReactNode) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || hint ? `${id}-msg` : undefined,
  } as const;
}

export const Input = forwardRef<HTMLInputElement, Common & InputHTMLAttributes<HTMLInputElement>>(function Input(
  { label, hint, error, labelAside, optional, className, ...rest },
  ref,
) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} labelAside={labelAside} optional={optional}>
      <input ref={ref} {...a11y(id, error, hint)} className={clsx(controlClass, "h-11", error ? "border-weak" : "border-rule", className)} {...rest} />
    </FieldShell>
  );
});

export const PasswordInput = forwardRef<HTMLInputElement, Common & Omit<InputHTMLAttributes<HTMLInputElement>, "type">>(
  function PasswordInput({ label, hint, error, labelAside, optional, className, ...rest }, ref) {
    const id = useId();
    const [visible, setVisible] = useState(false);
    const Icon = visible ? EyeOff : Eye;
    return (
      <FieldShell id={id} label={label} hint={hint} error={error} labelAside={labelAside} optional={optional}>
        <div className="relative">
          <input
            ref={ref}
            type={visible ? "text" : "password"}
            {...a11y(id, error, hint)}
            className={clsx(controlClass, "h-11 pr-12", error ? "border-weak" : "border-rule", className)}
            {...rest}
          />
          <IconButton
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible((v) => !v)}
            className="absolute right-1.5 top-1/2 -translate-y-1/2"
          >
            <Icon aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
          </IconButton>
        </div>
      </FieldShell>
    );
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, Common & TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { label, hint, error, labelAside, optional, className, ...rest },
  ref,
) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} labelAside={labelAside} optional={optional}>
      <textarea
        ref={ref}
        {...a11y(id, error, hint)}
        className={clsx(controlClass, "min-h-[120px] py-2.5 leading-relaxed", error ? "border-weak" : "border-rule", className)}
        {...rest}
      />
    </FieldShell>
  );
});

export const Select = forwardRef<HTMLSelectElement, Common & SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { label, hint, error, labelAside, optional, className, children, ...rest },
  ref,
) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} labelAside={labelAside} optional={optional}>
      <select ref={ref} {...a11y(id, error, hint)} className={clsx(controlClass, "h-11", error ? "border-weak" : "border-rule", className)} {...rest}>
        {children}
      </select>
    </FieldShell>
  );
});
