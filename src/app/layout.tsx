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
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
