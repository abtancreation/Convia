"use client";

import { Eye, EyeSlash, Lock1, Sms } from "iconsax-reactjs";
import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; /** Sits opposite the label. */ aside?: ReactNode };

/** A labelled input on a dark panel, with an icon for emails and a show button for passwords. */
export function Field({ label, name, type, aside, ...input }: Props) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const password = type === "password";
  const Icon = type === "email" ? Sms : password ? Lock1 : null;
  const Toggle = shown ? Eye : EyeSlash;
  return (
    <div className="flex flex-col gap-2 text-base leading-none">
      <div className="flex items-center justify-between">
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      <div className="flex h-14 items-center rounded border border-white/15 px-4 focus-within:border-brand-200">
        {Icon && <Icon size="1.5rem" className="mr-2 shrink-0" />}
        <input
          id={id}
          name={name}
          type={password && shown ? "text" : type}
          required
          {...input}
          className="h-full w-full min-w-0 bg-transparent text-lg font-light placeholder:text-white/40 focus:outline-none"
        />
        {password && (
          <button type="button" aria-label={shown ? "Hide password" : "Show password"} onClick={() => setShown(!shown)} className="-mr-2 shrink-0 cursor-pointer p-2">
            <Toggle size="1.5rem" />
          </button>
        )}
      </div>
    </div>
  );
}
