import type { NextConfig } from "next";

// 研究の置き場のページ。.md を付けた URL と、Markdown をほしがる AI には、app/md が答える
const pages = ["/research", "/en/research"].flatMap((root) => [root, `${root}/:section`, `${root}/:section/:slug`]);
// ほかのサイトのプログラム（ブラウザで動くゲームなど）からも読めるようにする
const open = ["Origin", "Headers"].map((name) => ({ key: `Access-Control-Allow-${name}`, value: "*" }));

const nextConfig: NextConfig = {
  experimental: {
    // ルートレイアウトが言語ごとに分かれているため、404 は app/global-not-found.tsx で描画する
    globalNotFound: true,
  },
  // MCP だけは、呼ばれたときに記事と部品を読む
  outputFileTracingIncludes: { "/api/mcp": ["./src/content/research/**/*", "./src/research/**/*"] },
  rewrites: async () => ({
    beforeFiles: [
      ...pages.map((source) => ({ source: `${source}.md`, destination: `/md${source}` })),
      ...pages.map((source) => ({ source, has: [{ type: "header" as const, key: "accept", value: ".*text/markdown.*" }], destination: `/md${source}` })),
    ],
    afterFiles: [],
    fallback: [],
  }),
  headers: async () =>
    ["/r/:path*", "/skills/:path*", "/.well-known/agent-skills/:path*", "/api/mcp", "/llms.txt", "/llms-full.txt", ...pages.map((p) => `${p}.md`)]
      .map((source) => ({ source, headers: open })),
};

export default nextConfig;
