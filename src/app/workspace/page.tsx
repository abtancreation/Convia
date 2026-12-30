import type { Metadata } from "next";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata: Metadata = { title: "Workspace" };

export default function WorkspacePage() {
  return <ComingSoon title="Your workspace" />;
}
