export const ACCESS_COOKIE = 'segue_at';
export const REFRESH_COOKIE = 'segue_rt';

/** Parse a TTL like `15m`, `7d`, `3600s` into milliseconds. */
export function ttlToMs(ttl: string): number {
  const match = /^(\d+)\s*([smhd])?$/.exec(ttl.trim());
  if (!match) return 15 * 60 * 1000;
  const n = Number(match[1]);
  const unit = { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[match[2] ?? 's']!;
  return n * unit;
}

/** Root (platform) session cookies, kept separate so the root can also open a workspace. */
export const ROOT_ACCESS_COOKIE = 'segue_root_at';
export const ROOT_REFRESH_COOKIE = 'segue_root_rt';

/** Public pages (careers site) name their workspace with this header. */
export const WORKSPACE_HEADER = 'x-workspace';

/** Claims carried by workspace tokens. `typ` keeps root and workspace tokens apart. */
export interface WorkspaceTokenPayload {
  sub: string;
  ws: string;
  typ: 'ws';
  /** Set for the root account's support sessions; they keep working in a suspended workspace. */
  imp?: boolean;
  jti?: string;
}

export interface RootTokenPayload {
  sub: string;
  typ: 'root';
  jti?: string;
}
