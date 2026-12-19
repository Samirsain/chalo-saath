import type { NextConfig } from "next";

// Runs on webpack: this PC's Application Control blocks Next's native SWC binary, so Turbopack can't start.
const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://example.supabase.co');
const nextConfig: NextConfig = {
  // 160 and 544 fit the landing page's thumbnails and step pictures on a phone.
  // Profile pictures and posts are served from Supabase Storage's public bucket.
  images: { formats: ['image/avif', 'image/webp'], imageSizes: [32, 48, 64, 96, 128, 160, 256, 384, 544], remotePatterns: [{ protocol: 'https', hostname: supabase.hostname, pathname: '/storage/v1/object/public/media/**' }] },
};

export default nextConfig;
