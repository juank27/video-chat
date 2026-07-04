import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // engine.io's canonical path is /socket.io/ (trailing slash). Next's default
  // trailing-slash normalization 308-redirects it to /socket.io BEFORE rewrites
  // run, so the proxied request 404s on the backend.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      {
        source: "/socket.io",
        destination: "http://localhost:3001/socket.io",
      },
      {
        source: "/socket.io/:path*",
        destination: "http://localhost:3001/socket.io/:path*",
      },
    ];
  },
};

export default nextConfig;
