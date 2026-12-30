"use client";

import { Crown1, LogoutCurve, Notification, People, User } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useAppDispatch, useAppSelector } from "@/hooks/store";
import { live } from "@/lib/live";
import { planName } from "@/lib/plans";
import { logOut } from "@/services/authService";
import { organizerActions } from "@/store/slices/organizerSlice";
import { workspaceActions } from "@/store/slices/workspaceSlice";

export const eventTabs = [
  { id: "", label: "All Events" },
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "drafts", label: "Drafts" },
];

/** A round button that opens a small white box under it. */
function Popover({ label, button, children }: { label: string; button: ReactNode; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => !box.current?.contains(event.target as Node) && setOpen(false);
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)} className="flex size-10 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-[#181818] text-white lg:size-12">
        {button}
      </button>
      {open && <div className="absolute top-full right-0 z-40 mt-3 w-62 rounded-2xl bg-white p-5 text-base text-black shadow-2xl">{children(() => setOpen(false))}</div>}
    </div>
  );
}

export function Header() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.organizer.user);
  const { slug } = useParams<{ slug?: string }>();
  const path = usePathname();
  const show = useSearchParams().get("show") ?? "";
  const home = path === "/workspace";
  // Phones keep the event tabs to the two pages that show them in the design.
  const tabsOnPhone = home || path === `/workspace/${slug}`;

  async function leave() {
    try {
      await logOut();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn’t log you out. Try again.");
      return;
    }
    // The sign-in check around the workspace then opens the log in page.
    dispatch(organizerActions.signedOut());
    if (live) dispatch(workspaceActions.outdated());
  }

  return (
    <header className="flex flex-wrap items-center justify-between gap-y-5 px-6 pt-6 pb-6 lg:gap-0 lg:px-20 lg:pt-10 lg:pb-16">
      <Link href="/workspace" className="lg:mr-auto">
        <Image src="/landing/logo.svg" alt="Convia workspace" width={241} height={71} preload className="h-auto w-[7rem] lg:w-[10.25rem]" />
      </Link>
      <nav aria-label="Events" className={`order-last -mx-6 w-[calc(100%+3rem)] gap-3.5 overflow-x-auto px-6 lg:order-none lg:mx-0 lg:mr-20 lg:flex lg:w-auto lg:gap-4 lg:px-0 ${tabsOnPhone ? "flex" : "hidden"}`}>
        {eventTabs.map(({ id, label }) => (
          <Link
            key={label}
            href={id ? `/workspace?show=${id}` : "/workspace"}
            aria-current={home && show === id ? "page" : undefined}
            className="flex h-9 shrink-0 items-center rounded-full bg-[#181818] px-5 text-base leading-none font-light text-white transition hover:bg-[#2a2a2a] aria-[current=page]:bg-white aria-[current=page]:font-medium aria-[current=page]:text-black lg:h-[2.625rem] lg:px-6 lg:text-lg"
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-2">
        <Popover label="Notifications" button={<Notification size="1.5rem" className="size-5 lg:size-6" />}>
          {() => <p>No new notifications.</p>}
        </Popover>
        <Popover label="Your account" button={<Image src={user?.photo ?? "/events/avatar-a.webp"} alt="" width={160} height={160} unoptimized={Boolean(user?.photo)} className="size-full object-cover" />}>
          {(close) => (
            <>
              <p className="truncate font-semibold">{user?.name}</p>
              <p className="truncate text-sm text-[#6b6b6b]">{user?.email}</p>
              <hr className="-mx-5 my-4 border-line" />
              <Link href="/workspace/profile" onClick={close} className="flex h-10 items-center gap-3 hover:text-brand"><User size="1.25rem" /> Profile settings</Link>
              <Link href="/workspace/team" onClick={close} className="flex h-10 items-center gap-3 hover:text-brand"><People size="1.25rem" /> Team</Link>
              <Link href="/workspace/plan" onClick={close} className="flex h-10 items-center gap-3 hover:text-brand"><Crown1 size="1.25rem" /> Plan{live && user?.plan && <span className="ml-auto rounded-full bg-panel px-2.5 py-1 text-xs leading-none">{planName[user.plan]}</span>}</Link>
              <button type="button" onClick={leave} className="flex h-10 w-full cursor-pointer items-center gap-3 text-danger hover:opacity-80"><LogoutCurve size="1.25rem" /> Log out</button>
            </>
          )}
        </Popover>
        <Link href="/create" className="ml-2 hidden h-12 items-center rounded-full bg-white px-6 text-base font-medium text-black transition hover:bg-brand-50 lg:flex">Create Event</Link>
      </div>
    </header>
  );
}
