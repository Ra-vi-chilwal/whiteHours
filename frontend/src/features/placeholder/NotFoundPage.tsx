import { MapPinOff } from "lucide-react";
import { Notice } from "../../components/ui/Notice";
import { TextLink } from "../../components/ui/TextLink";

export function NotFoundPage() {
  return (
    <div className="max-w-reading">
      <h1 className="text-h2 sm:text-h1">Page not found</h1>
      <Notice icon={MapPinOff} title="Nothing lives at this address" className="mt-8" action={<TextLink to="/">Go to the dashboard</TextLink>}>
        The link may be from an older version of the app.
      </Notice>
    </div>
  );
}
