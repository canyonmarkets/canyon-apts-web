import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets phones on the home network reach the dev server (local signing-page tests).
  // DEV ONLY — production (canyon-apts.com) is unaffected by this list.
  // ⚠ These are DHCP addresses and they move. If a phone gets a blank page on
  // /sign/<token>, check the dev-server log for "Blocked cross-origin request"
  // and add the new IP here, then restart the dev server.
  allowedDevOrigins: ["192.168.12.217", "192.168.12.199"],
};

export default nextConfig;
