"use client";

import { Image as ImageIcon, Trash } from "iconsax-reactjs";
import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";
import { readCover } from "@/lib/cover";

type Props = { title: string; hint: string; value: string; onChange: (value: string) => void; /** Shape of the preview, for example "aspect-video". */ shape?: string };

/** Choose, change or remove one picture, by button or by dropping it in. */
export function ImagePicker({ title, hint, value, onChange, shape = "aspect-video" }: Props) {
  const [busy, setBusy] = useState(false);

  async function choose(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await readCover(file));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn’t open that picture.");
    } finally {
      setBusy(false);
    }
  }

  const picker = (label: string, className: string) => (
    <label className={`flex h-12 cursor-pointer items-center justify-center rounded-full px-6 text-base font-medium transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${className}`}>
      {busy ? "Opening…" : label}
      <input type="file" aria-label={`${label}: ${title}`} accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );

  if (value) {
    return (
      <div className={`relative overflow-hidden rounded-2xl bg-panel ${shape}`}>
        <Image src={value} alt={title} fill unoptimized className="object-cover" />
        <div className="absolute inset-x-3 bottom-3 flex justify-end gap-2">
          {picker("Change image", "bg-white text-brand hover:bg-brand-50")}
          <button type="button" aria-label={`Remove: ${title}`} onClick={() => onChange("")} className="flex size-12 cursor-pointer items-center justify-center rounded-full bg-white text-danger"><Trash size="1.25rem" /></button>
        </div>
      </div>
    );
  }
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); void choose(e.dataTransfer.files[0]); }}
      className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[#a0a0a0] p-6 text-center text-[#6b6b6b]"
    >
      <ImageIcon size="4rem" />
      <p className="mt-3 text-xl leading-none font-medium">{title}</p>
      <p className="mt-2 text-sm leading-tight font-light">{hint}</p>
      <div className="mt-5">{picker("Upload Image", "bg-brand-50 text-brand hover:bg-brand-200")}</div>
    </div>
  );
}
