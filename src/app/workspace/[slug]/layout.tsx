import type { ReactNode } from "react";
import { EventFrame } from "@/components/workspace/EventFrame";

export default function EventLayout({ children }: { children: ReactNode }) {
  return <EventFrame>{children}</EventFrame>;
}
