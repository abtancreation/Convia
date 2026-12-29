import Image from "next/image";
import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="inline-block">
      <Image src="/logo.png" alt="Convia" width={130} height={38} priority />
    </Link>
  );
}
