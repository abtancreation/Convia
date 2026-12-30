import type { User } from "@/types";
import { read, write } from "./sampleStorage";

/**
 * Sample only: accounts aren't connected, so any details work, nothing is emailed
 * and passwords are never kept. The signed-in name lasts as long as the browser tab.
 */
const USER = "convia-user";
const PENDING = "convia-signup";

export const currentUser = () => read<User>(USER);

export async function logIn(email: string): Promise<User> {
  const user = { name: email.split("@")[0], email };
  write(USER, user);
  return user;
}

export async function saveProfile(user: User): Promise<User> {
  if (!write(USER, user)) throw new Error("We couldn’t save that. Try a smaller photo.");
  return user;
}

export async function logOut(): Promise<void> {
  write(USER, null);
}

export async function signUp(name: string, email: string): Promise<void> {
  write(PENDING, { name, email });
}

export async function verifyEmail(code: string): Promise<User> {
  const user = read<User>(PENDING);
  if (!user) throw new Error("Start by creating your account.");
  if (!/^\d{6}$/.test(code)) throw new Error("The code has 6 digits.");
  write(USER, user);
  write(PENDING, null);
  return user;
}

export async function requestPasswordReset(): Promise<void> {}
export async function resetPassword(): Promise<void> {}
