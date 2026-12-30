import Image from "next/image";

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

/** A host's photo, or their initials. */
export function HostPicture({ name, photo, className = "size-10" }: { name: string; photo?: string; className?: string }) {
  return photo ? <Image src={photo} alt="" width={160} height={160} unoptimized={photo.startsWith("data:")} className={`shrink-0 rounded-full object-cover ${className}`} />
    : <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full bg-brand-200 text-sm leading-none font-medium text-brand-950 ${className}`}>{initials(name) || "?"}</span>;
}
