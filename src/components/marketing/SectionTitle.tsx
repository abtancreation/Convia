import type { ReactNode } from "react";

export function SectionTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`mx-auto max-w-[1200px] text-center text-[32px] leading-[1.05] font-bold tracking-[-0.05em] md:text-[64px] md:leading-none ${className}`}>
      {children}
    </h2>
  );
}
