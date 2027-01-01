import { describe, expect, it } from "vitest";
import { createSoloGame } from "./create";
import { SoloEngine } from "./engine";

describe("a CPU game with a blind last call", () => {
  const config = { name: "Me", bots: [{ name: "Bot", level: "easy" as const }] };

  it("keeps the rule when dealt again, and is off by default", () => {
    const engine = new SoloEngine(createSoloGame({ ...config, blindLast: true }));
    expect(engine.view().blindLast).toBe(true);
    engine.restart();
    expect(engine.view().blindLast).toBe(true);
    expect(new SoloEngine(createSoloGame(config)).view().blindLast).toBe(false);
  });
});
