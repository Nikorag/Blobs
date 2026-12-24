/**
 * Which build this is: the website, the phone and tablet app, or the big-screen app that only shows
 * The Board. See scripts/build-android.mjs.
 */
export type AppKind = "web" | "handheld" | "board";
export const APP = (process.env.NEXT_PUBLIC_BLOBS_APP || "web") as AppKind;

/** Where the API lives: this site on the web, the hosted game from inside an app. */
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "";

/** The public website, for links and QR codes that other people will open. Browser only. */
export const siteOrigin = (): string => API_BASE || location.origin;

export const inviteUrl = (code: string): string => `${siteOrigin()}/room/${code}`;

export const cleanCode = (raw: string): string => raw.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);

// Apps are static files, so they can't have a page per table. The code goes in the query instead.
export const roomPath = (code: string, app: AppKind = APP): string => (app === "web" ? `/room/${code}` : `/room/?code=${code}`);
export const boardPath = (code: string, app: AppKind = APP): string => (app === "board" ? `/?code=${code}` : `/board/${code}`);
/** Where The Board asks for a code. */
export const BOARD_HOME = APP === "board" ? "/" : "/board";
