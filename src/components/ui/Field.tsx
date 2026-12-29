import type { InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; name: string };

export function Field({ label, name, ...input }: Props) {
  return (
    <label className="flex flex-col gap-2 text-sm font-medium">
      {label}
      <input
        name={name}
        required
        {...input}
        className="h-14 rounded-lg border border-white/15 bg-transparent px-4 text-base font-normal placeholder:text-white/40 focus:border-brand-200 focus:outline-none"
      />
    </label>
  );
}
