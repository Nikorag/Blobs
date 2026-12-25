import { Suspense } from "react";
import { RoomFromQuery } from "@/components/RoomFromQuery";

export const metadata = { title: "Blobs · Table" };

/** A table by `?code=`. The Android app uses this; the website's own links go to /room/CODE. */
export default function Page() {
  return (
    <Suspense fallback={<main className="min-h-dvh" />}>
      <RoomFromQuery />
    </Suspense>
  );
}
