import type { NextConfig } from "next";

// Runs on webpack: this PC's Application Control blocks Next's native SWC binary, so Turbopack can't start.
const nextConfig: NextConfig = {};

export default nextConfig;
