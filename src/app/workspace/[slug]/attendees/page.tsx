import type { Metadata } from "next";
import { Attendees } from "@/components/workspace/Attendees";

export const metadata: Metadata = { title: "Attendees" };

export default function AttendeesPage() {
  return <Attendees />;
}
