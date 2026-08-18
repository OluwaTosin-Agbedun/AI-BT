import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
    ],
    /**
     * Images are served straight from Unsplash's CDN instead of through Next's
     * optimiser.
     *
     * Image Optimization is a metered resource on Vercel's Hobby plan, and this
     * site draws on 42 distinct remote photographs, each requested at several
     * srcset widths — easily the largest consumer of that quota and a standing
     * reason to be nudged toward Pro. Bypassing the optimiser removes that usage
     * entirely.
     *
     * It costs little here because every URL in src/data/images.ts already asks
     * Unsplash for the exact width the placement needs (640 for card
     * thumbnails, 1200 for hero panels, 2000 for the full-bleed home hero) with
     * `auto=format`, so Unsplash returns a correctly sized AVIF/WebP itself.
     * Measured warm, direct delivery was ~259ms against ~110ms via the
     * optimiser: slightly slower, and no longer billable.
     *
     * If this is ever re-enabled, restore `minimumCacheTTL` — the URLs are
     * immutable per photo id and size, so a long TTL is safe and a cold optimise
     * measured ~2.9s against ~110ms once cached.
     */
    unoptimized: true,
  },
};

export default nextConfig;
