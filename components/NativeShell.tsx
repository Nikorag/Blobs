"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { APP } from "@/lib/client/app";

/** Android's Back button: close the open sheet, else go home, else leave the app. */
export function NativeShell() {
  const router = useRouter();
  useEffect(() => {
    if (APP === "web") return;
    let remove: (() => void) | undefined;
    let gone = false;
    void import("@capacitor/app").then(async ({ App }) => {
      const handle = await App.addListener("backButton", () => {
        const dialogs = document.querySelectorAll('[role="dialog"]');
        const close = dialogs[dialogs.length - 1]?.querySelector<HTMLElement>('button[aria-label="Close"]');
        if (!window.dispatchEvent(new Event("app:back", { cancelable: true }))) return; // the screen used it
        if (close) close.click();
        else if (location.pathname !== "/" || location.search) router.push("/");
        else if (APP === "board") void App.exitApp();
        else void App.minimizeApp();
      });
      if (gone) void handle.remove();
      else remove = () => void handle.remove();
    });
    return () => {
      gone = true;
      remove?.();
    };
  }, [router]);
  return null;
}
