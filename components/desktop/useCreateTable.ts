"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { createBoardRoom } from "@/lib/client/api";
import { boardPath } from "@/lib/client/app";
import { rememberTable } from "@/lib/client/boardTables";

/** A fresh secret for each table, so holding one says nothing about any other. */
function newSecret(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Starts a table that this screen runs, then shows it. */
export function useCreateTable() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const going = useRef(false);

  const create = useCallback(async (): Promise<boolean> => {
    if (going.current) return false;
    going.current = true;
    setBusy(true);
    setError(null);
    try {
      const secret = newSecret();
      const { code, hostId } = await createBoardRoom(secret);
      rememberTable({ code, secret, hostId, createdAt: Date.now() });
      router.push(boardPath(code));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      return false;
    } finally {
      going.current = false;
      setBusy(false);
    }
  }, [router]);

  return { create, busy, error, clearError: () => setError(null) };
}
