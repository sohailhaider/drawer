/**
 * The board is entirely client-side — no server components fetching data, no
 * API routes — so it exports to plain static files and can be served from
 * GitHub Pages or any static host.
 *
 * On a project site the app lives under /<repo>, so assets need a base path.
 * The deploy workflow passes it in; local dev leaves it empty.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  basePath,
  assetPrefix: basePath || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
