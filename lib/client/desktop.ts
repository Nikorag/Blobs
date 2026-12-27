"use client";

import { useSyncExternalStore } from "react";
import { isDesktop, PadManager, watchDesktop } from "@/lib/padkit/padkit";
import { APP } from "./app";

/**
 * On a desktop or TV browser the website is only ever The Board. The Android apps never are: phones
 * have the game, and the TV app has its own screens (see components/BoardApp.tsx).
 */
const WEB = APP === "web";

const nothing = () => () => {};
const read = () => WEB && isDesktop();
const onServer = () => false;

/** False on the server and while hydrating, so phones always hydrate exactly what they were sent. */
export const useDesktop = (): boolean => useSyncExternalStore(WEB ? watchDesktop : nothing, read, onServer);

/** The one controller reader. Only the desktop screens start it. */
export const pads = new PadManager();
