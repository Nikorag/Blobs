import { cleanCode } from "./app";

export type DesktopRoute = { screen: "home" } | { screen: "board"; code: string } | { screen: "page" };

/**
 * What a desktop shows for an address. Player pages lead to the board: a table's own board if the
 * address names one, otherwise the board's front page. Only the privacy page is shown as it is.
 */
export function desktopRoute(pathname: string, query: string | null): DesktopRoute {
  const [first = "", second = ""] = pathname.split("/").filter(Boolean);
  if (first === "privacy") return { screen: "page" };
  if (first === "board" || first === "room") {
    const code = cleanCode(second || query || "");
    if (code.length === 4) return { screen: "board", code };
  }
  return { screen: "home" };
}
