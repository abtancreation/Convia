import type { Metadata } from "next";
import { EARLY_SHARE } from "@/lib/payouts";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of use" };

const clauses: [string, string][] = [
  ["Using Convia", "What Convia does, who can use it and the rules for accounts."],
  ["Buying tickets", "How orders, payments and ticket delivery work. One QR code admits one person."],
  ["Organizing events", "By publishing an event you agree to these terms. You are responsible for holding the event as described. If you cancel, every buyer is refunded the ticket price."],
  ["Fees and payouts", `Buyers pay Convia’s service fee on top of the ticket price. Organizers can withdraw up to ${EARLY_SHARE * 100}% of their ticket sales before the event ends, and the rest afterwards. New sales can be withdrawn after a day.`],
  ["Money withdrawn early", "If an event is cancelled after money was withdrawn, the organizer must pay that money back to Convia so buyers can be refunded. Until it is paid, Convia can hold it back from the organizer’s other events and take legal action to recover it. Time to pay: [confirm]."],
  ["Liability and disputes", "Limits of Convia’s responsibility and how disputes are settled under Nigerian law."],
  ["Contact", "Questions about these terms: [support email]."],
];

export default function TermsPage() {
  return <LegalPage title="Terms of use" clauses={clauses} />;
}
