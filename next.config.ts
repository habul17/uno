import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev badge sits over the Today tab on a phone-sized screen. Errors still show.
  devIndicators: false,
  poweredByHeader: false, // don't tell every visitor which framework runs the site
  // Safety headers on every page: no other site can show Uno inside a frame (to trick taps),
  // the browser never guesses a file's type, links don't leak full addresses, and the camera,
  // microphone and location stay off.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
