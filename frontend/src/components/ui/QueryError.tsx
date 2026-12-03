import { AlertTriangle, RotateCcw } from "lucide-react";
import { ApiError } from "../../lib/api";
import { Button } from "./Button";
import { Notice } from "./Notice";

/** Standard error state: what happened, plus a retry button. */
export function QueryError({ title, error, onRetry, retrying }: { title: string; error: unknown; onRetry: () => void; retrying?: boolean }) {
  return (
    <Notice
      role="alert"
      icon={AlertTriangle}
      title={title}
      action={
        <Button onClick={onRetry} loading={retrying} loadingText="Retrying…">
          <RotateCcw aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
          Retry
        </Button>
      }
    >
      {error instanceof ApiError ? error.message : "Something unexpected happened."}
    </Notice>
  );
}
