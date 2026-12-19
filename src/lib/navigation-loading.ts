// lib/navigation-loading.ts
import { useUiStore } from "@/stores/ui-store";

const DELAY_MS = 1000;

let timer: ReturnType<typeof setTimeout> | null = null;

/** Call on click, right before navigating. Shows the overlay only if the wait passes 1s. */
export function startNavigationTimer() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    useUiStore.getState().setNavLoading(true);
  }, DELAY_MS);
}

/** Call when the new page has arrived (or the navigation was abandoned). */
export function stopNavigationTimer() {
  if (timer) clearTimeout(timer);
  timer = null;
  useUiStore.getState().setNavLoading(false);
}
/**
 * Wraps a slow request. The overlay appears only if it takes longer than 1s.
 * keepUntilNavigation: leave the overlay up after success, because a page change
 * follows and will clear it (avoids a gap where the overlay disappears before the next page loads).
 */
export async function withSlowLoading<T>(
  task: () => Promise<T>,
  options: { keepUntilNavigation?: boolean } = {},
): Promise<T> {
  startNavigationTimer();
  let failed = true;
  try {
    const result = await task();
    failed = false;
    return result;
  } finally {
    if (failed || !options.keepUntilNavigation) stopNavigationTimer();
  }
}