"use client";

import { Crown1 } from "iconsax-reactjs";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { live } from "@/lib/live";
import { includes, planName, planWith, upgradeText, type Feature, type Plan } from "@/lib/plans";
import { Modal, wideBrand, wideSoft } from "./ui";

/** A small mark on buttons for things the plan doesn't include. */
export const PlanTag = ({ feature }: { feature: Feature }) => <span className="ml-1 rounded-full bg-[#ff6e00] px-1.5 py-1 text-[0.6875rem] leading-none font-semibold text-black">{planName[planWith(feature)]}</span>;

/** Where to go for a bigger plan. */
export function UpgradeLink({ feature, boss, className }: { feature: Feature; boss: boolean; className: string }) {
  if (!boss) return <p className="font-light">Ask the owner of this event to upgrade.</p>;
  return planWith(feature) === "business" ? <Link href="/contact" className={className}>Talk to us about Business</Link> : <Link href="/workspace/plan" className={className}>See Pro</Link>;
}

function UpgradeModal({ feature, boss, onClose }: { feature: Feature; boss: boolean; onClose: () => void }) {
  return (
    <Modal title={`Move to ${planName[planWith(feature)]}`} onClose={onClose}>
      <span className="mb-6 flex size-14 items-center justify-center rounded-full bg-[#fff6ef] text-[#b34d05]"><Crown1 size="1.75rem" /></span>
      <p className="text-lg leading-snug">{upgradeText[feature]}</p>
      <div className="mt-8 flex flex-col gap-3">
        <UpgradeLink feature={feature} boss={boss} className={wideBrand} />
        <button type="button" className={wideSoft} onClick={onClose}>Not now</button>
      </div>
    </Modal>
  );
}

/** Runs something the plan includes, and explains the upgrade when it doesn't. The backend checks again. */
export function usePlanGate(plan: Plan, boss = true): { has: (feature: Feature, used?: number) => boolean; allow: (feature: Feature, run: () => void, used?: number) => void; gate: ReactNode } {
  const [needs, setNeeds] = useState<Feature | null>(null);
  const has = (feature: Feature, used = 0) => !live || includes(plan, feature, used);
  return { has, allow: (feature, run, used) => (has(feature, used) ? run() : setNeeds(feature)), gate: needs && <UpgradeModal feature={needs} boss={boss} onClose={() => setNeeds(null)} /> };
}
