import type { NextConfig } from "next";
import path from "path";

// The active Vercel host uses vercel.json for redirects and headers.
// firebase.json retains equivalents for the optional Firebase Hosting target.
const nextConfig: NextConfig = {
  experimental: { useTypeScriptCli: false },
  output: "export",
  turbopack: {
    root: path.resolve(__dirname),
  },
  poweredByHeader: false,
};
export default nextConfig;
