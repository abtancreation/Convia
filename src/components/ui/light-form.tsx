"use client";

import { ArrowDown2, Calendar, Clock } from "iconsax-reactjs";
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

/* Form controls on white: creating an event and the workspace pop-ups. */

const box = "flex h-14 w-full items-center rounded border border-[#d8d8d8] bg-white focus-within:border-brand";
const inner = "h-full w-full min-w-0 bg-transparent px-4 text-lg font-light placeholder:text-[#767676] focus:outline-none";
export const digits = (text: string) => text.replace(/\D/g, "").slice(0, 9).replace(/^0+(?=\d)/, "");
export const grouped = (text: string) => (text ? Number(text).toLocaleString("en-NG") : "");

export function Labelled({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-base leading-none">{label}</label>
      {children(id)}
    </div>
  );
}

type TextProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & { label: string; onText: (text: string) => void; before?: ReactNode; after?: ReactNode };

export function Text({ label, onText, before, after, ...input }: TextProps) {
  return (
    <Labelled label={label}>
      {(id) => (
        <span className={box}>
          {before}
          <input id={id} required {...input} onChange={(e) => onText(e.target.value)} className={inner} />
          {after}
        </span>
      )}
    </Labelled>
  );
}

export function Select({ label, onText, children, ...select }: Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange"> & { label: string; onText: (text: string) => void }) {
  return (
    <Labelled label={label}>
      {(id) => (
        <span className={`${box} relative`}>
          <select id={id} required {...select} onChange={(e) => onText(e.target.value)} className={`${inner} cursor-pointer appearance-none pr-12`}>{children}</select>
          <ArrowDown2 size="1.5rem" className="pointer-events-none absolute right-4 text-[#7a7a7a]" />
        </span>
      )}
    </Labelled>
  );
}

/** A native date or time box, with the design's icon in place of the browser's. */
export function When({ label, type, value, onText, min, required = true }: { label: string; type: "date" | "time"; value: string; onText: (text: string) => void; min?: string; required?: boolean }) {
  const Icon = type === "date" ? Calendar : Clock;
  return (
    <span className={`${box} relative pl-4`}>
      <Icon size="1.5rem" className="shrink-0 text-[#7a7a7a]" />
      <input
        type={type}
        aria-label={label}
        required={required}
        value={value}
        min={min}
        onChange={(e) => onText(e.target.value)}
        className={`${inner} appearance-none px-1.5 text-left [color-scheme:light] [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0`}
      />
    </span>
  );
}

export function TextArea({ label, value, onText, ...input }: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange"> & { label: string; onText: (text: string) => void }) {
  return (
    <Labelled label={label}>
      {(id) => <textarea id={id} required maxLength={3000} {...input} value={value} onChange={(e) => onText(e.target.value)} className="h-44 w-full resize-y rounded border border-[#d8d8d8] bg-white p-4 text-lg leading-snug font-light placeholder:text-[#767676] focus:border-brand focus:outline-none" />}
    </Labelled>
  );
}

/** A small on/off switch with its label beside it. */
export function Toggle({ label, checked, onChange, tone = "peer-checked:bg-brand" }: { label: ReactNode; checked: boolean; onChange: (checked: boolean) => void; tone?: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm leading-none">
      {label}
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className={`relative h-5 w-9 shrink-0 rounded-full bg-[#c9c1d2] transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand after:absolute after:top-[0.1875rem] after:left-[0.1875rem] after:size-3.5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4 ${tone}`} />
    </label>
  );
}
