import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Refund policy" };

const clauses: [string, string][] = [
  ["Cancelled events", "If an organizer cancels, buyers are refunded to the card or account they paid with."],
  ["Postponed events", "Whether tickets stay valid or can be refunded: [confirm]."],
  ["Change of mind", "Whether a buyer can ask for a refund, and until when: [confirm]."],
  ["Fees", "Whether service fees are returned: [confirm]."],
  ["How long it takes", "Banks can take a few working days to show a refund."],
  ["Contact", "Refund questions: [support email]."],
];

export default function RefundsPage() {
  return <LegalPage title="Refund policy" clauses={clauses} />;
}
