import type { Metadata } from "next";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata: Metadata = { title: "Talk to our team" };

export default function ContactPage() {
  return <ComingSoon title="Talk to our team" />;
}
