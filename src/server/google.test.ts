import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { logInWithGoogle, saveProfile, whoIs } from "./accounts";
import { connect, one, type Db } from "./db";
import { endTrip, startTrip, type GoogleApp } from "./google";

const site = "https://convia.test";

describe("Google sign-in", () => {
  let server: Server;
  let app: GoogleApp;
  let claims: Record<string, unknown>;
  let asked: URLSearchParams;
  beforeAll(async () => {
    server = createServer(async (request, response) => {
      let text = "";
      for await (const part of request) text += part;
      asked = new URLSearchParams(text);
      response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id_token: `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y` }));
    });
    await new Promise<void>((done) => server.listen(0, done));
    app = { id: "convia-app", secret: "s", url: `http://localhost:${(server.address() as AddressInfo).port}` };
  });
  afterAll(() => server.close());

  it("accepts only an answer meant for us, for this visit, about a confirmed email", async () => {
    const { url, trip } = startTrip(app, site, "publish");
    expect(new URL(url).searchParams.get("redirect_uri")).toBe(`${site}/api/account/google/callback`);
    expect(url).not.toContain(trip.verifier);
    const good = { iss: "https://accounts.google.com", aud: "convia-app", exp: Date.now() / 1000 + 60, nonce: trip.nonce, sub: "123", email: "Ada@Gmail.com", email_verified: true, name: "Ada Obi" };
    const finish = (extra = {}, state = trip.state, from: typeof trip | null = trip) => { claims = { ...good, ...extra }; return endTrip(app, site, from, { code: "c", state }); };
    expect(await finish()).toEqual({ googleId: "123", email: "ada@gmail.com", name: "Ada Obi", sure: true });
    expect(asked.get("code_verifier")).toBe(trip.verifier);
    expect((await finish({ email: "ada@yahoo.com" })).sure).toBe(false);
    for (const bad of [{ aud: "other" }, { nonce: "other" }, { exp: 1 }, { iss: "https://evil.test" }, { email_verified: false }, { sub: undefined }]) await expect(finish(bad)).rejects.toThrow("didn’t sign you in");
    await expect(finish({}, "other")).rejects.toThrow();
    await expect(finish({}, trip.state, null)).rejects.toThrow();
  });

  describe.skipIf(!process.env.TEST_DATABASE_URL)("accounts", () => {
    let db: Db;
    beforeAll(() => { db = connect(process.env.TEST_DATABASE_URL!, 5); });
    afterAll(() => db.end());
    const person = (sure = true) => ({ googleId: randomUUID(), email: `${randomUUID()}@gmail.com`, name: "Ada Obi", sure });

    it("creates an account once, and finds it again after the email changed", async () => {
      const ada = person();
      const first = (await whoIs(db, await logInWithGoogle(db, ada)))!;
      expect(first).toMatchObject({ email: ada.email, passwordless: true });
      expect(await one(db, "select role from members where user_id = $1", [first.id])).toEqual({ role: "owner" });
      expect((await whoIs(db, await logInWithGoogle(db, { ...ada, email: `new-${ada.email}` })))!.id).toBe(first.id);
      await saveProfile(db, first.id, { name: "Ada O." });
      await expect(saveProfile(db, first.id, { name: "Ada", password: { current: "", next: "long-enough" } })).rejects.toThrow("sign in with Google");
    });

    it("joins an existing account only when Google runs the mailbox", async () => {
      const ada = person(false);
      const { id } = (await one<{ id: string }>(db, "insert into users (email, name, password_hash) values ($1, 'Ada', 'x') returning id", [ada.email]))!;
      await expect(logInWithGoogle(db, ada)).rejects.toMatchObject({ status: 409 });
      const user = (await whoIs(db, await logInWithGoogle(db, { ...ada, sure: true })))!;
      expect(user.id).toBe(id);
      expect(user.passwordless).toBeUndefined();
      // Another Google account can't take it over afterwards.
      await expect(logInWithGoogle(db, { ...ada, googleId: "other", sure: true })).rejects.toMatchObject({ status: 409 });
    });
  });
});
