import { backdrop, type Band, type Glow } from "@/lib/glow";

type Layers = (Glow | Band)[];

/** The colour glows behind a page or section, measured from its top. Phones have their own set in the design. */
export function Backdrop({ wide, phone, className = "inset-0" }: { wide?: Layers; phone?: Layers; className?: string }) {
  return (
    <>
      {wide && <div aria-hidden className={`pointer-events-none absolute ${phone ? "hidden lg:block" : ""} ${className}`} style={{ background: backdrop(wide) }} />}
      {phone && <div aria-hidden className={`pointer-events-none absolute lg:hidden ${className}`} style={{ background: backdrop(phone) }} />}
    </>
  );
}
