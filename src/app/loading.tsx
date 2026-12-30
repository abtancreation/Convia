import { ConviaMark } from "@/components/brand/ConviaMark";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="grid min-h-screen place-items-center bg-black text-white">
      <ConviaMark play="loop" className="w-28 lg:w-36" />
    </div>
  );
}
