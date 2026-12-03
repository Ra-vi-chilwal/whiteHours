import { useEffect, useRef, useState } from "react";
import clsx from "clsx";

/**
 * Live mic waveform from a Web Audio analyser. Opens its own mic stream while `active`
 * and releases it when inactive or unmounted.
 */
export function Waveform({ active, className, label = "Microphone level" }: { active: boolean; className?: string; label?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let cancelled = false;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        setBlocked(true);
        return;
      }
      if (cancelled) return stream.getTracks().forEach((t) => t.stop());
      setBlocked(false);
      ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const ink = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() || "#1b1a17";

      const draw = () => {
        const c = canvas.current;
        const g = c?.getContext("2d");
        if (!c || !g) return;
        const { width, height } = c.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        if (c.width !== width * dpr) {
          c.width = width * dpr;
          c.height = height * dpr;
        }
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        analyser.getByteTimeDomainData(data);
        g.clearRect(0, 0, width, height);
        g.lineWidth = 1.5;
        g.strokeStyle = ink;
        g.beginPath();
        const step = width / data.length;
        data.forEach((v, i) => {
          const y = (v / 255) * height;
          if (i === 0) g.moveTo(0, y);
          else g.lineTo(i * step, y);
        });
        g.stroke();
        raf = requestAnimationFrame(draw);
      };
      draw();
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close();
    };
  }, [active]);

  return (
    <div className={clsx("skeu-well relative h-12 w-full rounded border border-rule", className)}>
      <canvas ref={canvas} role="img" aria-label={label} className="h-full w-full" />
      {!active && <span aria-hidden="true" className="absolute inset-x-3 top-1/2 h-px bg-rule" />}
      {blocked && <p className="absolute inset-0 flex items-center px-3 text-meta text-ink-soft">Microphone is blocked in this browser.</p>}
    </div>
  );
}
