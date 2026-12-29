import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy policy" };

const clauses: [string, string][] = [
  ["What we collect", "Name, email, phone number, order history and check-in records."],
  ["Why we collect it", "To issue tickets, process payments, admit guests and keep accounts secure."],
  ["Who sees it", "The organizer of an event you register for, and our payment provider, Paystack."],
  ["How long we keep it", "[Retention period — confirm]."],
  ["Your rights", "Ask to see, correct or delete your data under the Nigeria Data Protection Act."],
  ["Contact", "Privacy requests: [privacy email]."],
];

export default function PrivacyPage() {
  return <LegalPage title="Privacy policy" clauses={clauses} />;
}
