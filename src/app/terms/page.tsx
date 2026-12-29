import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of use" };

const clauses: [string, string][] = [
  ["Using Convia", "What Convia does, who can use it and the rules for accounts."],
  ["Buying tickets", "How orders, payments and ticket delivery work. One QR code admits one person."],
  ["Organizing events", "What organizers are responsible for, including accurate event details."],
  ["Fees and payouts", "Platform fees, payment processing fees and when organizers are paid: [confirm]."],
  ["Liability and disputes", "Limits of Convia’s responsibility and how disputes are settled under Nigerian law."],
  ["Contact", "Questions about these terms: [support email]."],
];

export default function TermsPage() {
  return <LegalPage title="Terms of use" clauses={clauses} />;
}
