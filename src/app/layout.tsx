import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { asTheme, PAGE_COLOR, THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Uno",
  description: "One day at a time.",
  appleWebApp: { capable: true, title: "Uno", statusBarStyle: "black-translucent" },
};

async function theme() {
  return asTheme((await cookies()).get(THEME_COOKIE)?.value);
}

export async function generateViewport(): Promise<Viewport> {
  const picked = await theme();
  return {
    // The phone's status bar matches the page.
    themeColor:
      picked === "system"
        ? [
            { media: "(prefers-color-scheme: light)", color: PAGE_COLOR.light },
            { media: "(prefers-color-scheme: dark)", color: PAGE_COLOR.dark },
          ]
        : PAGE_COLOR[picked],
    viewportFit: "cover",
    maximumScale: 1, // no pinch zoom: the owner asked for an app that stays put
    userScalable: false,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme={await theme()}>
      <body>
        {/* What the phone needs to install Uno as an app. Not app/manifest.ts: Next's own link leaves
            out the cookies, so the site's login wall turns the request away and nothing installs. */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
        {children}
      </body>
    </html>
  );
}
