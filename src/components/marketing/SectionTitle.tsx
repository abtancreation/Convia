import type { ReactNode } from "react";

export function SectionTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`mx-auto max-w-[75rem] text-center text-[2rem] leading-[1.05] font-bold tracking-[-0.05em] md:text-[4rem] md:leading-none ${className}`}>
      {children}
    </h2>
  );
}
