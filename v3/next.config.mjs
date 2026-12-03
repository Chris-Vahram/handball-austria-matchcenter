/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: process.cwd(),
  // Snapshots are read with fs at render time (src/data/index.ts), so they must ship with the server functions.
  outputFileTracingIncludes: { "/**": ["./src/data/**/*.json"] }
};

export default nextConfig;
