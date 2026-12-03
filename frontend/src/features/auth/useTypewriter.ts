import { useEffect, useState } from "react";

/** Reveals `text` one character at a time. Returns the full text at once when disabled. */
export function useTypewriter(text: string, enabled: boolean, msPerChar = 32) {
  const [count, setCount] = useState(enabled ? 0 : text.length);

  useEffect(() => {
    if (!enabled) {
      setCount(text.length);
      return;
    }
    setCount(0);
    const id = window.setInterval(() => {
      setCount((n) => {
        if (n >= text.length) {
          window.clearInterval(id);
          return n;
        }
        return n + 1;
      });
    }, msPerChar);
    return () => window.clearInterval(id);
  }, [text, enabled, msPerChar]);

  return text.slice(0, count);
}
