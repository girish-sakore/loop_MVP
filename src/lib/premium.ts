import { cache } from "react";
import { prisma } from "@/lib/db";

export type PremiumStatus = {
  active: boolean;
  until: Date | null;
  plan: string | null;
};

/** Pure check, usable on any Date. */
export function isPremiumAt(until: Date | null | undefined, now = new Date()): boolean {
  return !!until && until.getTime() > now.getTime();
}

/**
 * One primary-key read per request. React cache() dedupes it across
 * components rendered in the same request. Never wrap this in
 * unstable_cache: a stale value would bring the logout bug back.
 */
export const getPremiumStatus = cache(async (userId: string): Promise<PremiumStatus> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { premiumUntil: true, plan: true },
  });
  const until = user?.premiumUntil ?? null;
  return { active: isPremiumAt(until), until, plan: user?.plan ?? null };
});

/** Convenience for call sites that only need a boolean. */
export async function hasPremium(userId: string): Promise<boolean> {
  return (await getPremiumStatus(userId)).active;
}