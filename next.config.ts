import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // ルートレイアウトが言語ごとに分かれているため、404 は app/global-not-found.tsx で描画する
    globalNotFound: true,
  },
  redirects: async () => [
    { source: "/research/:path+", destination: "/research", permanent: false },
    { source: "/en/research/:path+", destination: "/en/research", permanent: false },
    { source: "/research.md", destination: "/research", permanent: false },
    { source: "/en/research.md", destination: "/en/research", permanent: false },
  ],
};

export default nextConfig;
