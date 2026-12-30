import { formatNaira } from "@/lib/money";
import type { OrderLines } from "@/types";

type Props = { title: string; tierName: string; quantity: number; lines: OrderLines };

/** What is being bought and what it costs. */
export function OrderLinesList({ title, tierName, quantity, lines }: Props) {
  const rows = [
    { label: `${tierName} ${quantity}x`, value: formatNaira(lines.subtotal) },
    ...(lines.discount > 0 ? [{ label: "Discount", value: `−${formatNaira(lines.discount)}` }] : []),
    ...(lines.fees > 0 ? [{ label: "Fees", value: formatNaira(lines.fees) }] : []),
  ];
  return (
    <>
      <p className="text-2xl leading-none font-bold text-balance md:text-[2rem] md:leading-none">{title}</p>
      <dl className="mt-8 divide-y divide-[#454545] md:mt-10">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between py-4 first:pt-0">
            <dt className="text-base leading-none text-[#a0a0a0]">{row.label}</dt>
            <dd className="text-xl leading-none font-bold">{row.value}</dd>
          </div>
        ))}
        <div className="flex items-center justify-between pt-4">
          <dt className="text-base leading-none font-medium">Total</dt>
          <dd className="text-xl leading-none font-bold">{formatNaira(lines.total)}</dd>
        </div>
      </dl>
    </>
  );
}
