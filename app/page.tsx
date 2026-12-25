import { Suspense } from "react";
import { BoardApp } from "@/components/BoardApp";
import { Home } from "@/components/Home";
import { APP } from "@/lib/client/app";

export default function Page() {
  if (APP !== "board") return <Home />;
  return (
    <Suspense fallback={<main className="min-h-dvh" />}>
      <BoardApp />
    </Suspense>
  );
}
