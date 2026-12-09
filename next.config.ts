import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Private group pages and their API: never indexed, even if a link leaks.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
