"use client";

import { useState } from "react";
import { PricingPlans } from "./pricing-plans";
import { PricingFooter } from "./pricing-footer";
import type { PlanKey } from "@/lib/plan-display";

interface PricingCheckoutProps {
  userEmail?: string;
  userName?: string;
  trialEligible: boolean;
  notice?: string | null;
}

export function PricingCheckout({
  userEmail,
  userName,
  trialEligible,
  notice,
}: PricingCheckoutProps) {
  const [plan, setPlan] = useState<PlanKey>("yearly");

  return (
    <>
      {notice && (
        <p className="p-msg" role="status">
          {notice}
        </p>
      )}
      <PricingPlans onPlanChange={setPlan} />
      <PricingFooter
        plan={plan}
        userEmail={userEmail}
        userName={userName}
        trialEligible={trialEligible}
      />
    </>
  );
}