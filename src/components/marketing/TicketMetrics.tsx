import { Lettering } from "@/components/ui/Lettering";
import { SoldBar } from "@/components/ui/SoldBar";

/* Sizes are shares of the artwork's width (cqw), so the group scales as one picture. */
function Tier({ name, price, sold, total, card, bar, fill, ink, className }: { name: string; price: string; sold: number; total: number; card: string; bar: string; fill: string; ink: string; className: string }) {
  return (
    <div className={`absolute w-[77.8cqw] rounded-[1.8cqw] px-[4.8cqw] pt-[2.4cqw] pb-[2.4cqw] text-black shadow-[0_1cqw_4cqw_rgb(0_0_0/0.25)] ${card} ${className}`}>
      <p className="flex justify-between text-[3.55cqw] leading-none"><span className="font-medium">{name}</span><span>{price}</span></p>
      <SoldBar part={sold} whole={total} fill={fill} className={`mt-[4.6cqw] h-[5.9cqw] rounded-full ${bar}`}>
        <span className={`absolute inset-0 flex items-center px-[8cqw] text-[2.95cqw] leading-none font-bold ${ink}`}>{sold} / {total}</span>
      </SoldBar>
    </div>
  );
}

/** Two ticket types and the attendee count, stacked like loose tickets. */
export function TicketMetrics() {
  return (
    <div className="@container relative mx-auto w-full max-w-[39.375rem] lg:translate-x-10">
      <div className="relative h-[79cqw]">
        <div className="absolute top-[16cqw] left-[13cqw] w-[46.4cqw] rounded-[2.2cqw] bg-[#f4fcdc] px-[4.5cqw] pt-[9.5cqw] pb-[9.5cqw] text-black">
          <p className="text-[4.5cqw] leading-none text-[#567119]">Attendees</p>
          <div className="mt-[4.4cqw] w-[18.5cqw]"><Lettering name="metric-896" text="896" className="w-full!" /></div>
          <p className="mt-[3cqw] text-[2.8cqw] leading-none">10.2% vs last period</p>
        </div>
        <Tier name="VIP" price="₦150,000" sold={180} total={300} card="bg-[#f9f5ff]" bar="bg-[#9267f4]" fill="#e2cffd" ink="text-[#5b4191]" className="top-[6cqw] left-0 rotate-[10deg]" />
        <Tier name="VVIP" price="₦150,000" sold={64} total={100} card="bg-[#f4fcdc]" bar="bg-[#85b216]" fill="#aeec01" ink="text-[#485d18]" className="top-[54cqw] left-[2cqw] -rotate-[5deg]" />
      </div>
    </div>
  );
}
