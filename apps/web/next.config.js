/** @type {import('next').NextConfig} */
const nextConfig = {
  // Only used for the self-hosted Docker build (apps/web/Dockerfile). Vercel
  // has its own output tracing and sets VERCEL=1 during its build — leaving
  // this on there would just produce a redundant, unused standalone bundle.
  ...(process.env.VERCEL ? {} : { output: 'standalone' }),
};

module.exports = nextConfig;
