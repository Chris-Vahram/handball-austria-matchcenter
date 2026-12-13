/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: process.cwd(),
  // Snapshots are read with fs at render time (src/data/index.ts), so they must ship with the server functions.
  // Archive bundles are gzip (add-archive-cups-density, design 6) and must be traced explicitly.
  outputFileTracingIncludes: { "/**": ["./src/data/**/*.json", "./src/data/**/*.json.gz"] }
};

export default nextConfig;
