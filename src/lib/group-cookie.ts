import { getAuth } from "@/lib/auth";
import { hashToken } from "@/domain/tokens";
import type { GroupViewer } from "@/services/groups";

export function guestCookieName(token: string): string {
  return `tg_guest_${hashToken(token).slice(0, 12)}`;
}

function parseCookieHeader(header: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!header) return map;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      map.set(key, decodeURIComponent(val));
    } catch {
      map.set(key, val);
    }
  }
  return map;
}

export async function resolveGroupViewer(
  request: Request,
  token: string,
): Promise<GroupViewer> {
  let hostUserId: string | null = null;
  try {
    const session = await getAuth().api.getSession({ headers: request.headers });
    hostUserId = session?.user?.id ?? null;
  } catch {
    hostUserId = null;
  }
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const guestSecret = cookies.get(guestCookieName(token)) ?? null;
  return { hostUserId, guestSecret };
}
