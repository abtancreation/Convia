import { useState } from "react";
import { goTo } from "@/components/brand/PageCurtain";
import { copyText } from "@/components/workspace/ui";
import { live } from "@/lib/live";
import { changeEvent } from "@/services/workspaceService";
import type { EntryPoint } from "@/types";
import { toast } from "sonner";
import { useWork } from "./useWork";

/** Makes the link staff open to scan at one entry point. A real one carries a code that connects their phones. */
export function useScanLink() {
  const { slug } = useWork();
  const [busy, setBusy] = useState(false);
  const make = async (entryId: string) => (live ? (await changeEvent(slug, { do: "entry.link", id: entryId })).link! : `/scan/${slug}?at=${entryId}`);
  async function open(entryId: string) {
    setBusy(true);
    try {
      goTo(await make(entryId));
    } catch (error) {
      toast.error((error as Error).message);
      setBusy(false);
    }
  }
  const copy = (entry: EntryPoint) => copyText(make(entry.id).then((path) => `${location.origin}${path}`), `${entry.name} link copied`);
  return { open, copy, busy };
}
