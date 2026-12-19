// components/layout/navigation-overlay.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useUiStore } from "@/stores/ui-store";
import { stopNavigationTimer } from "@/lib/navigation-loading";

const MIN_VISIBLE_MS = 400; // once shown, stay at least this long so it never flickers
const SAFETY_MS = 30000;    // give up if a navigation never completes

function Spinner() {
  return (
    <span
      role="status"
      className="box-border inline-block size-10"
      style={{ color: "var(--mb-t0, currentColor)" }}
    >
      <style>{`
        @keyframes nav-overlay-fade {
          0% { opacity: 1; }
          100% { opacity: 0.15; }
        }
      `}</style>
      <span
        aria-hidden="true"
        className="relative top-1/2 left-1/2 block size-full"
      >
        {Array.from({ length: 12 }, (_, index) => (
          <span
            key={index}
            className="absolute top-[-3.9%] left-[-10%] block h-[8%] w-[24%] rounded-full bg-current"
            style={{
              transform: `rotate(${index * 30}deg) translate(146%)`,
              animation: "nav-overlay-fade 1.2s linear infinite",
              animationDelay: `${(1.2 / 12) * (index - 12)}s`,
            }}
          />
        ))}
      </span>
      <span className="sr-only">Loading</span>
    </span>
  );
}

export default function NavigationOverlay() {
  const pathname = usePathname();
  const isNavLoading = useUiStore((s) => s.isNavLoading);
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);

  // The new page has arrived: cancel the timer and clear the flag.
  useEffect(() => {
    stopNavigationTimer();
  }, [pathname]);

  useEffect(() => {
    if (isNavLoading) {
      shownAt.current = Date.now();
      setVisible(true);
      const safety = setTimeout(stopNavigationTimer, SAFETY_MS);
      return () => clearTimeout(safety);
    }
    const remaining = Math.max(0, MIN_VISIBLE_MS - (Date.now() - shownAt.current));
    const hide = setTimeout(() => setVisible(false), remaining);
    return () => clearTimeout(hide);
  }, [isNavLoading]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-surface/90 backdrop-blur-sm">
      <Spinner />
    </div>
  );
}