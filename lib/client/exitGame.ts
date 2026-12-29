// The main menu's Exit, on a desktop or TV only.

// Where an ordinary browser tab ends up, since a script may not close it.
export const EXIT_HOME = "https://www.nikorag.co.uk";
export const EXIT_WAIT_MS = 400;

type Launcher = { exit?: () => void };

export function exitGame(): void {
  const launcher = (window as unknown as { ZontoLauncher?: Launcher }).ZontoLauncher;
  if (typeof launcher?.exit === "function") {
    try {
      // The launcher takes the game down in its own time: no fallback here, or
      // a web page could flash up on the TV while it does.
      launcher.exit();
      return;
    } catch {
      // A broken launcher must not leave a dead button.
    }
  }
  window.close();
  window.setTimeout(() => window.location.assign(EXIT_HOME), EXIT_WAIT_MS);
}
