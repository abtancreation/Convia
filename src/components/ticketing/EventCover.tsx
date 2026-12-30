import Image from "next/image";
import type { ConviaEvent } from "@/types";

/** Square event artwork, with a colour wash when the organizer hasn't added one. */
export function EventCover({ event, className = "", sizes }: { event: ConviaEvent; className?: string; sizes: string }) {
  const image = event.cover ?? event.poster;
  return (
    <div className={`relative aspect-square overflow-hidden bg-gradient-to-br from-brand to-yellow ${className}`}>
      {image && <Image src={image} alt="" fill preload sizes={sizes} className="object-cover" />}
    </div>
  );
}
