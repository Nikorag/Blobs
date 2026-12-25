"use client";

import { useEffect } from "react";
import { APP } from "@/lib/client/app";

/** Keeps a copy of the game on the device so CPU games open without a connection. */
export function Offline() {
  useEffect(() => {
    if (APP === "web" && process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
