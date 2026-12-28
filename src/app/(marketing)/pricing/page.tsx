import type { Metadata } from "next";
import { bricolage, inter } from "@/lib/marketing-fonts";
import { Footer } from "@/components/landing/sections";
import { getAuthSession } from "@/lib/auth-session";
import { getBillingState, type BillingState } from "@/lib/billing";
import { PricingBenefits } from "@/components/pricing/pricing-benefits";
import { PricingCheckout } from "@/components/pricing/pricing-checkout";
import { PricingManage } from "@/components/pricing/pricing-manage";
import {
  PricingExtras,
  SignInToSubscribe,
} from "@/components/pricing/pricing-extras";
import {
  formatDate,
  isManagingKind,
  type ManagingKind,
} from "@/lib/plan-display";

export const metadata: Metadata = {
  title: "Pricing | Loop",
  description:
    "Play every game and every past edition with Loop Premium. Free to start, cancel anytime.",
};

function noticeFor(b: BillingState): string | null {
  if (b.kind === "halted") {
    return "Your last payment didn't go through. Subscribe again to keep playing after your current access ends.";
  }
  if (b.kind === "legacy" && b.premiumUntil) {
    return `Your current access runs until ${formatDate(b.premiumUntil)}. Subscribe to renew automatically.`;
  }
  return null;
}

export default async function PricingPage() {
  const session = await getAuthSession();
  const user = session?.user;
  const billing = user ? await getBillingState(user.id) : null;

  return (
    <main className={`landing ${bricolage.variable} ${inter.variable}`}>
      <div className="p-wrap">
        <section className="p-head">
          <p className="l-kicker">Premium</p>
          <h1 className="l-display l-h1">Pick how often you play.</h1>
          <p className="l-lead">
            Start free. Upgrade when Loop becomes a habit.
          </p>
        </section>

        <PricingBenefits />

        {billing && isManagingKind(billing.kind) ? (
          <PricingManage
            kind={billing.kind as ManagingKind}
            plan={billing.plan}
            premiumUntil={billing.premiumUntil}
            trialEnd={billing.trialEnd}
          />
        ) : user?.email ? (
          <PricingCheckout
            userEmail={user.email}
            userName={user.name ?? undefined}
            trialEligible={billing?.trialEligible ?? false}
            notice={billing ? noticeFor(billing) : null}
          />
        ) : (
          <SignInToSubscribe />
        )}

        <PricingExtras />
      </div>

      <Footer />
    </main>
  );
}