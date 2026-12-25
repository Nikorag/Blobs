"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cleanCode } from "@/lib/client/app";
import { JoinByCode } from "./JoinByCode";
import { Logo } from "./Logo";
import { RoomClient } from "./RoomClient";

export function RoomFromQuery() {
  const code = cleanCode(useSearchParams().get("code") ?? "");
  if (code.length === 4) return <RoomClient key={code} code={code} />;
  return (
    <main className="safe-top safe-bottom mx-auto grid min-h-dvh max-w-md place-items-center px-5 text-center">
      <div className="space-y-4">
        <Logo compact />
        <h1 className="text-2xl font-extrabold">Which table?</h1>
        <JoinByCode />
        <Link href="/" className="btn btn-primary w-full">
          Back to home
        </Link>
      </div>
    </main>
  );
}
