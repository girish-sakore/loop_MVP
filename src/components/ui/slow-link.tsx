// components/ui/slow-link.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps, MouseEvent } from "react";
import { startNavigationTimer } from "@/lib/navigation-loading";

/** Drop-in replacement for next/link that starts the 1s cold-start timer on click. */
export default function SlowLink({ href, onClick, target, ...props }: ComponentProps<typeof Link>) {
  const pathname = usePathname();

  function handleClick(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    if (e.defaultPrevented) return;
    // Not a plain in-tab navigation: no timer.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (target === "_blank") return;
    // Already on this page: nothing will change, so the timer would never clear.
    if (typeof href === "string" && href === pathname) return;
    startNavigationTimer();
  }

  return <Link href={href} target={target} onClick={handleClick} {...props} />;
}
