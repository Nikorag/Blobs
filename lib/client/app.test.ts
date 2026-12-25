import { describe, expect, it } from "vitest";
import { boardPath, cleanCode, roomPath } from "./app";

describe("table links", () => {
  it("use a page per table on the web and a query inside the apps", () => {
    expect(roomPath("ABCD", "web")).toBe("/room/ABCD");
    expect(roomPath("ABCD", "handheld")).toBe("/room/?code=ABCD");
    expect(boardPath("ABCD", "web")).toBe("/board/ABCD");
    expect(boardPath("ABCD", "board")).toBe("/?code=ABCD");
  });

  it("tidy up typed codes", () => {
    expect(cleanCode(" ab-c1de")).toBe("ABCD");
  });
});
