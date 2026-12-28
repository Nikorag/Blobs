import type { Metadata, Viewport } from "next";
import { Fredoka } from "next/font/google";
import { AudioUnlock } from "@/components/AudioUnlock";
import { CosmeticsProvider } from "@/components/CosmeticsProvider";
import { DesktopGate, PhonePads } from "@/components/desktop/DesktopGate";
import { NativeShell } from "@/components/NativeShell";
import { Offline } from "@/components/Offline";
import { SettingsEffects } from "@/components/SettingsEffects";
import { StudioSplash } from "@/components/StudioSplash";
import { ZontoProvider } from "@/components/ZontoProvider";
import { APP } from "@/lib/client/app";
import { GATE_SCRIPT } from "@/lib/client/gateScript";
import "./globals.css";
import "./desktop.css";

const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Blobs",
  description: "The trick-calling card game. Say how many tricks you'll win, then win exactly that many.",
  applicationName: "Blobs",
  appleWebApp: { capable: true, title: "Blobs", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0a0e2a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script marks desktop screens before the first paint, which the server can't know about.
    <html lang="en" suppressHydrationWarning data-tv={APP === "board" ? "" : undefined} className={`${fredoka.variable} h-full antialiased`}>
      {APP === "web" && (
        <head>
          <script dangerouslySetInnerHTML={{ __html: GATE_SCRIPT }} />
        </head>
      )}
      <body className="min-h-dvh">
        <ZontoProvider>
          <CosmeticsProvider>
            <StudioSplash>
              <DesktopGate>{children}</DesktopGate>
            </StudioSplash>
          </CosmeticsProvider>
          <PhonePads />
          <AudioUnlock />
          <SettingsEffects />
          <Offline />
          <NativeShell />
        </ZontoProvider>
      </body>
    </html>
  );
}
