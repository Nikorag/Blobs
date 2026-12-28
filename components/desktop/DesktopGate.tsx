"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect } from "react";
import { desktopNow, useDesktop } from "@/lib/client/desktop";
import { GamepadNavigator } from "../GamepadNavigator";

// Phones never download this.
const DesktopShell = dynamic(() => import("./DesktopShell"), { ssr: false });

/** On a desktop screen, The Board instead of whatever page was asked for. Anywhere else, just the page. */
export function DesktopGate({ children }: { children: React.ReactNode }) {
  const desktop = useDesktop();
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    // "ready" ends the hiding that GATE_SCRIPT began: the phone page has gone by now.
    if (desktop) dataset.desktop = "ready";
    // `desktop` is always false while hydrating. Clearing the mark then would show the phone page for a frame.
    else if (!desktopNow()) delete dataset.desktop;
  }, [desktop]);
  return desktop ? <DesktopShell>{children}</DesktopShell> : children;
}

/** Controller support for phones, tablets and the TV app. The desktop screens have their own, so the two never both run. */
export function PhonePads() {
  return useDesktop() ? null : <GamepadNavigator />;
}
