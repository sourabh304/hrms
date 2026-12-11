import type { NextConfig } from 'next';

/**
 * Normalise API_URL so common input mistakes do not cause a redirect loop:
 * a trailing slash makes the upstream path `//api/...` (Vercel answers with a 308),
 * and plain http:// on a public host gets a 308 to https. Next passes either redirect
 * back to the browser as `/api/...`, which hits this rewrite again, forever.
 */
function apiOrigin(raw: string | undefined): string {
  let value = (raw ?? '').trim() || 'http://localhost:4400';
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  const url = new URL(value);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!local && url.protocol === 'http:') url.protocol = 'https:';
  return url.origin;
}

const API_URL = apiOrigin(process.env.API_URL);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The browser talks to the NestJS API through this same origin, so auth
  // cookies are first-party and no CORS is needed in the browser.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
};

export default nextConfig;
