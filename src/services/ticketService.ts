import { live } from "@/lib/live";
import { api } from "./api";

/** Emails someone their tickets. Nothing is sent until the backend is on. */
export async function sendMyTickets(email: string): Promise<void> {
  if (live) await api("tickets/find", "POST", { email });
}
