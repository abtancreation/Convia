import { backend, ip, reply } from "@/server/app";
import { limit } from "@/server/limits";
import { checkDiscount } from "@/server/orders";

/** Tells checkout what a code takes off. */
export const POST = (request: Request) =>
  reply(async () => {
    const { db } = backend();
    await limit(db, `discount:${ip(request)}`, 300, 15);
    return checkDiscount(db, await request.json());
  });
