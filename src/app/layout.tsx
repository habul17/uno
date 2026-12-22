import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Uno",
  description: "One day at a time.",
  appleWebApp: { capable: true, title: "Uno", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#161616", // the app's black, so the phone's status bar matches it
  viewportFit: "cover",
  maximumScale: 1, // no pinch zoom: the owner asked for an app that stays put
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* What the phone needs to install Uno as an app. Not app/manifest.ts: Next's own link leaves
            out the cookies, so the site's login wall turns the request away and nothing installs. */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
        {children}
      </body>
    </html>
  );
}
