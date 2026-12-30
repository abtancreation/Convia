import type { Metadata } from "next";
import { Suspense } from "react";
import { CreateEvent } from "@/components/create/CreateEvent";

export const metadata: Metadata = { title: "Create an event" };

export default function CreatePage() {
  return (
    <Suspense>
      <CreateEvent />
    </Suspense>
  );
}
