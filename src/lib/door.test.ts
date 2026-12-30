import { describe, expect, it } from "vitest";
import { catchUp, fingerprint, judge, nextBatch, openDoor, updateGuests, type GuestList } from "./door";

const code = (id: string) => `${id}.seal-of-${id}`;
async function list(ids: string[], extra: Partial<GuestList> = {}): Promise<GuestList> {
  return {
    entry: { id: "e", name: "Main gate", types: [] },
    types: [{ id: "reg", name: "Regular" }, { id: "vip", name: "VIP" }],
    tickets: await Promise.all(ids.map(async (id, i) => [id, await fingerprint(code(id)), i % 2, `Guest ${id}`, 1] as GuestList["tickets"][number])),
    at: "2027-08-22T17:00:00.000Z",
    ...extra,
  };
}
const reply = (results: { id: string; ticket: string; result: string }[], inside: [string, string, string][] = [], entry: "active" | "closed" = "active") => ({ results, inside, entry, at: "2027-08-22T18:00:00.000Z" });

describe("a door phone", () => {
  it("answers by itself and keeps the scan until the server has it", async () => {
    const door = openDoor(await list(["A", "B"]));
    expect(await judge(door, code("A"), { offline: true })).toMatchObject({ answer: "admitted", holder: "Guest A" });
    expect(await judge(door, code("A"), { offline: true })).toMatchObject({ answer: "already_in", where: "Main gate" });
    expect(nextBatch(door).scans).toHaveLength(2);
    // The reply got lost: the same scans go out again, with the same ids.
    expect(nextBatch(door).scans.map((scan) => scan.id)).toEqual(door.waiting.map((scan) => scan.id));
    catchUp(door, reply(door.waiting.map((scan, i) => ({ id: scan.id, ticket: "A", result: i ? "already_in" : "admitted" }))));
    expect(door.waiting).toHaveLength(0);
    expect(await judge(door, code("A"))).toMatchObject({ answer: "already_in" });
  });
  it("turns away made-up codes, refunded tickets and the wrong type", async () => {
    const door = openDoor(await list(["A", "B"], { entry: { id: "e", name: "VIP gate", types: ["vip"] } }));
    expect((await judge(door, "A.guess")).answer).toBe("not_found");
    expect((await judge(door, "https://example.com")).answer).toBe("not_found");
    expect((await judge(door, code("A"))).answer).toBe("wrong_entry");
    const [id, print, type, holder] = (await list(["A", "B"])).tickets[1];
    updateGuests(door, { ...(await list([])), entry: door.entry, tickets: [[id, print, type, holder, 0]] });
    expect((await judge(door, code("B"))).answer).toBe("void");
  });
  it("accepts a typed ID in small letters", async () => {
    const door = openDoor(await list(["CNV-7K2M-Q9XD"]));
    expect((await judge(door, " cnv-7k2m-q9xd ", { typed: true })).answer).toBe("admitted");
  });
  it("learns who went in at other doors", async () => {
    const door = openDoor(await list(["A"]));
    catchUp(door, reply([], [["A", "2027-08-22T17:30:00.000Z", "Back gate"]]));
    expect(await judge(door, code("A"))).toMatchObject({ answer: "already_in", where: "Back gate" });
  });
  it("reports a ticket two doors let in while offline", async () => {
    const door = openDoor(await list(["A"]));
    await judge(door, code("A"), { offline: true, id: "s1" });
    expect(catchUp(door, reply([{ id: "s1", ticket: "A", result: "already_in" }], [["A", "2027-08-22T17:30:00.000Z", "Back gate"]]))).toEqual([{ ticket: "A", where: "Back gate", at: "2027-08-22T17:30:00.000Z" }]);
    expect(await judge(door, code("A"))).toMatchObject({ where: "Back gate" });
  });
  it("stops letting people in once the server says the door is closed", async () => {
    const door = openDoor(await list(["A"]));
    catchUp(door, reply([], [], "closed"));
    expect((await judge(door, code("A"))).answer).toBe("closed");
  });
});
