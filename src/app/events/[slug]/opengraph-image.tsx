import { ImageResponse } from "next/og";
import { getEvent } from "@/services/eventService";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Event on Convia";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const event = await getEvent((await params).slug);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#5a2899", color: "white" }}>
        <div style={{ fontSize: 32, color: "#ffcf01" }}>Convia</div>
        <div style={{ fontSize: 80, marginTop: 24 }}>{event?.title ?? "Event"}</div>
        <div style={{ fontSize: 36, marginTop: 24 }}>{event?.venue ?? ""}</div>
      </div>
    ),
    size,
  );
}
