import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Header } from "@/components/workspace/Header";
import { SignedIn } from "@/components/workspace/SignedIn";

export const metadata: Metadata = { title: { default: "Workspace", template: "%s · Convia workspace" }, robots: { index: false } };

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <SignedIn>
        <div className="wash-workspace flex min-h-screen flex-col">
          <Header />
          {children}
        </div>
      </SignedIn>
    </Suspense>
  );
}
