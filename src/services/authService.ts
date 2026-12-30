import { live } from "@/lib/live";
import type { User } from "@/types";
import { api } from "./api";
import { read, write } from "./sampleStorage";

/**
 * With the backend on, accounts are real and the login lives in a cookie that scripts can't read.
 * Without it, any details work, nothing is emailed, and passwords are never kept.
 */
const USER = "convia-user";
const PENDING = "convia-signup";

export async function currentUser(): Promise<User | null> {
  return live ? (await api<{ user: User | null }>("account/session")).user : read<User>(USER);
}

export async function logIn(email: string, password: string): Promise<User> {
  if (live) return api("account/session", "POST", { email, password });
  const user = { name: email.split("@")[0], email };
  write(USER, user);
  return user;
}

export type Passwords = { current: string; next: string };

export async function saveProfile(user: User, before: User, password?: Passwords): Promise<User> {
  if (live) {
    const photo = user.photo === before.photo ? undefined : (user.photo ?? null);
    return api("account/profile", "PUT", { name: user.name, phone: user.phone, photo, password });
  }
  if (!write(USER, user)) throw new Error("We couldn’t save that. Try a smaller photo.");
  return user;
}

export async function logOut(): Promise<void> {
  if (live) await api("account/session", "DELETE");
  else write(USER, null);
}

export async function signUp(name: string, email: string, password: string): Promise<void> {
  if (live) await api("account/signup", "POST", { name, email, password });
  else write(PENDING, { name, email });
}

export async function verifyEmail(code: string): Promise<User> {
  if (!/^\d{6}$/.test(code)) throw new Error("The code has 6 digits.");
  if (live) return api("account/verify", "POST", { code });
  const user = read<User>(PENDING);
  if (!user) throw new Error("Start by creating your account.");
  write(USER, user);
  write(PENDING, null);
  return user;
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (live) await api("account/reset", "POST", { email });
}
export async function resetPassword(password: string, key: string): Promise<void> {
  if (live) await api("account/reset", "PUT", { key, password });
}

/** Emails the code that is needed to create or change the payout PIN. */
export const startPin = () => api<{ ok: true }>("account/pin", "POST", {});
export const savePin = (code: string, pin: string) => api<User>("account/pin", "PUT", { code, pin });
