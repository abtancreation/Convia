import { createHash } from "node:crypto";
import { z } from "zod";
import type { Next } from "../lib/next";
import { newToken } from "./codes";
import { Problem } from "./problem";

export type GoogleApp = { id: string; secret: string; /** Only for tests: stands in for Google. */ url?: string };
/** Kept in the visitor's browser between leaving for Google and coming back. */
export type Trip = { state: string; nonce: string; verifier: string; next: Next };
export type GoogleUser = { googleId: string; email: string; name: string; /** Google runs this mailbox, so nobody else can be using the address. */ sure: boolean };

const back = (site: string) => `${site}/api/account/google/callback`;
const failed = () => new Problem("Google didn’t sign you in. Please try again.", 400);

/** Where to send someone who wants to sign in with Google. */
export function startTrip(app: GoogleApp, site: string, next: Next): { url: string; trip: Trip } {
  const trip = { state: newToken(), nonce: newToken(), verifier: newToken(), next };
  const url = new URL(app.url ? `${app.url}/auth` : "https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: app.id, redirect_uri: back(site), response_type: "code", scope: "openid email profile", state: trip.state, nonce: trip.nonce,
    code_challenge: createHash("sha256").update(trip.verifier).digest("base64url"), code_challenge_method: "S256", prompt: "select_account",
  }).toString();
  return { url: url.toString(), trip };
}

const claims = z.object({ iss: z.enum(["https://accounts.google.com", "accounts.google.com"]), aud: z.string(), exp: z.number(), nonce: z.string(), sub: z.string().min(1), email: z.email().toLowerCase(), email_verified: z.literal(true), name: z.string().optional(), hd: z.string().optional() });

/** Swaps the code Google gave the browser for who it is. */
export async function endTrip(app: GoogleApp, site: string, trip: Trip | null, given: { code: string | null; state: string | null }): Promise<GoogleUser> {
  if (!trip || !given.code || given.state !== trip.state) throw failed();
  const response = await fetch(app.url ? `${app.url}/token` : "https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: app.id, client_secret: app.secret, code: given.code, code_verifier: trip.verifier, grant_type: "authorization_code", redirect_uri: back(site) }),
    signal: AbortSignal.timeout(10_000),
  });
  const answer = (await response.json().catch(() => ({}))) as { id_token?: string; error?: string };
  if (!response.ok || !answer.id_token) {
    console.error("Google sign-in", response.status, answer.error);
    throw failed();
  }
  // This came straight from Google over a secure connection, so its signature needs no second check.
  const user = claims.safeParse(JSON.parse(Buffer.from(answer.id_token.split(".")[1] ?? "", "base64url").toString() || "{}"));
  if (!user.success || user.data.aud !== app.id || user.data.nonce !== trip.nonce || user.data.exp * 1000 < Date.now()) throw failed();
  const { sub, email, name, hd } = user.data;
  return { googleId: sub, email, name: (name?.trim() || email.split("@")[0]).slice(0, 60), sure: email.endsWith("@gmail.com") || Boolean(hd) };
}
