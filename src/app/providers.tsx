"use client";

import { useState } from "react";
import { Provider } from "react-redux";
import { Toaster } from "sonner";
import { makeStore } from "@/store";

export function Providers({ children }: { children: React.ReactNode }) {
  const [store] = useState(makeStore);
  return (
    <Provider store={store}>
      {children}
      <Toaster position="top-center" richColors />
    </Provider>
  );
}
