import type { Metadata } from "next";
import { Payouts } from "@/components/workspace/Payouts";

export const metadata: Metadata = { title: "Payouts" };

export default function PayoutsPage() {
  return <Payouts />;
}
