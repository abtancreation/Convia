"use client";

import { Add, Camera, Trash } from "iconsax-reactjs";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { HostPicture } from "@/components/ui/HostPicture";
import { Text } from "@/components/ui/light-form";
import { useChange } from "@/hooks/useChange";
import { useWork } from "@/hooks/useWork";
import { readCover } from "@/lib/cover";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import { Modal, wideBrand, wideSoft } from "./ui";

const LIMIT = 10;

/** Names the people hosting the event. They are shown on the event page and get no access. */
export function HostsModal({ onClose }: { onClose: () => void }) {
  const { work, slug, boss } = useWork();
  const { save, busy } = useChange();
  const [hosts, setHosts] = useState(() => (work.event.hosts?.length ? work.event.hosts : [{ name: "" }]).map((host, key) => ({ photo: undefined as string | undefined, ...host, key })));
  const [error, setError] = useState("");
  const change = (key: number, next: { name?: string; photo?: string }) => { setHosts((all) => all.map((host) => (host.key === key ? { ...host, ...next } : host))); setError(""); };

  async function choose(key: number, file?: File) {
    if (!file) return;
    try {
      change(key, { photo: await readCover(file, 320) });
    } catch (problem) {
      toast.error((problem as Error).message);
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (hosts.some((host) => host.photo && !host.name.trim())) return setError("Add a name for every host.");
    const named = hosts.filter((host) => host.name.trim()).map(({ name, photo }) => ({ name: name.trim(), photo }));
    const failed = await save({ do: "event.save", hosts: named }, workspaceActions.eventUpdated({ slug, event: { hosts: named }, at: new Date().toISOString() }));
    if (failed) return setError(failed);
    toast.success("Hosts saved");
    onClose();
  }

  return (
    <Modal title="Hosts" intro="They’re shown on your event page, next to you." onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <ul className="flex flex-col gap-4">
          {hosts.map((host, i) => (
            <li key={host.key} className="flex items-end gap-3">
              <label className="relative mb-1 shrink-0 cursor-pointer rounded-full focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand">
                <HostPicture name={host.name} photo={host.photo} className="size-12" />
                <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full bg-white shadow"><Camera size="0.875rem" /></span>
                <input type="file" aria-label={`Photo of ${host.name || `host ${i + 1}`}`} accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { void choose(host.key, event.target.files?.[0]); event.target.value = ""; }} />
              </label>
              <div className="min-w-0 flex-1"><Text label={`Host ${i + 1}`} required={false} value={host.name} maxLength={60} placeholder="Full name" onText={(name) => change(host.key, { name })} /></div>
              <button type="button" aria-label={`Remove ${host.name || `host ${i + 1}`}`} onClick={() => setHosts(hosts.filter((other) => other !== host))} className="mb-1 flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full text-danger hover:bg-panel"><Trash size="1.25rem" /></button>
            </li>
          ))}
        </ul>
        {hosts.length < LIMIT && <button type="button" onClick={() => setHosts([...hosts, { name: "", photo: undefined, key: Math.max(-1, ...hosts.map((host) => host.key)) + 1 }])} className={`${wideSoft} mt-4`}><Add size="1.25rem" /> Add another host</button>}
        <p className="mt-6 text-sm leading-tight font-light">Hosts can’t open your workspace. {boss && <>To give someone access, <Link href={work.team ? `/workspace/team?of=${work.team}` : "/workspace/team"} className="font-medium text-brand underline">invite them to your team</Link>.</>}</p>
        {error && <p role="alert" className="mt-4 leading-tight font-medium text-danger">{error}</p>}
        <button type="submit" disabled={busy} className={`${wideBrand} mt-8`}>{busy ? "Saving…" : "Save hosts"}</button>
      </form>
    </Modal>
  );
}
