import { ArrowDown2, Sms } from "iconsax-reactjs";
import type { InputHTMLAttributes, ReactNode } from "react";
import type { Attendee } from "@/types";
import { inputBox, inputText } from "./styles";

const dialCodes = ["+234", "+233", "+229", "+228", "+237", "+254", "+27", "+44", "+1"];
const genders = ["Female", "Male", "Prefer not to say"];

function Box({ label, optional, children }: { label: string; optional?: boolean; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-base leading-none">
      <span>
        {label}
        {optional && <span className="text-white/60"> (optional)</span>}
      </span>
      {children}
    </label>
  );
}

function Input({ label, icon, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string; icon?: ReactNode }) {
  return (
    <Box label={label}>
      <span className={inputBox}>
        {icon && <span className="shrink-0 pl-4">{icon}</span>}
        <input required {...input} className={`${inputText} ${icon ? "pl-1.5" : ""}`} />
      </span>
    </Box>
  );
}

/** One person's details. `index` keeps the field names of several attendees apart. */
export function AttendeeFields({ index, value }: { index: number; value?: Attendee }) {
  const name = (field: string) => `${field}-${index}`;
  const auto = (token: string) => (index === 0 ? token : "off");
  const [dial = "+234", number = ""] = value?.phone.split(" ", 2) ?? [];
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Input label="First Name" name={name("firstName")} autoComplete={auto("given-name")} defaultValue={value?.firstName} />
      <Input label="Last Name" name={name("lastName")} autoComplete={auto("family-name")} defaultValue={value?.lastName} />
      <Input label="Email Address" name={name("email")} type="email" icon={<Sms size="1.5rem" />} placeholder="you@example.com" autoComplete={auto("email")} defaultValue={value?.email} />
      <Input label="Confirm Email Address" name={name("confirm")} type="email" icon={<Sms size="1.5rem" />} placeholder="you@example.com" autoComplete="off" defaultValue={value?.email} />
      <div className="flex min-w-0 flex-col gap-2 text-base leading-none">
        <label htmlFor={name("phone")}>
          Phone{index > 0 && <span className="text-white/60"> (optional)</span>}
        </label>
        <span className={inputBox}>
          <span className="relative flex h-full shrink-0 items-center">
            <select name={name("dial")} aria-label="Country code" defaultValue={dial} className="h-full cursor-pointer appearance-none bg-transparent pr-7 pl-4 text-lg font-light focus:outline-none [&>option]:text-black">
              {dialCodes.map((code) => <option key={code}>{code}</option>)}
            </select>
            <ArrowDown2 size="1.125rem" className="pointer-events-none absolute right-1" />
          </span>
          <input
            id={name("phone")}
            name={name("phone")}
            type="tel"
            required={index === 0}
            pattern="[0-9 ]{7,15}"
            title="Digits only, for example 801 234 5678"
            placeholder="801 234 5678"
            autoComplete={auto("tel-national")}
            defaultValue={number}
            className={`${inputText} pl-2`}
          />
        </span>
      </div>
      <Box label="Gender" optional>
        <span className={`${inputBox} relative`}>
          <select name={name("gender")} defaultValue={value?.gender ?? ""} className={`${inputText} cursor-pointer appearance-none pr-12 [&>option]:text-black`}>
            <option value="">Select</option>
            {genders.map((gender) => <option key={gender}>{gender}</option>)}
          </select>
          <ArrowDown2 size="1.5rem" className="pointer-events-none absolute right-4" />
        </span>
      </Box>
    </div>
  );
}

/** Reads one attendee back out of the submitted form. */
export function readAttendee(data: FormData, index: number): Attendee {
  const read = (field: string) => String(data.get(`${field}-${index}`) ?? "").trim();
  const digits = read("phone").replaceAll(" ", "");
  return {
    firstName: read("firstName"),
    lastName: read("lastName"),
    email: read("email"),
    phone: digits ? `${read("dial")} ${digits}` : "",
    gender: read("gender"),
  };
}
