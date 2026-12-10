import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";
import { limitNameFor, rateLimit } from "@/lib/rate-limit";

const { auth } = NextAuth(authConfig);

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Vérifie que la requête mutante vient bien de notre propre origine (anti-CSRF). */
function isSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin) {
    // Les navigateurs envoient toujours Origin sur les requêtes cross-site mutantes.
    // Sans Origin, on se rabat sur Sec-Fetch-Site quand il est présent.
    const site = req.headers.get("sec-fetch-site");
    return !site || site === "same-origin" || site === "none";
  }
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export default auth(async (req) => {
  const { pathname } = req.nextUrl;

  // 1. Pages protégées : redirection côté serveur si non connecté
  if (pathname.startsWith("/dashboard") && !req.auth) {
    const url = new URL("/", req.nextUrl.origin);
    url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }

  if (!pathname.startsWith("/api/")) return NextResponse.next();

  // Les crons Vercel s'authentifient avec CRON_SECRET (vérifié dans la route)
  if (pathname.startsWith("/api/cron/")) return NextResponse.next();

  // 2. CSRF : rejet des requêtes mutantes venant d'une autre origine
  // (les callbacks OAuth de NextAuth sont des GET, et ses POST ont leur propre jeton CSRF)
  if (MUTATING.has(req.method) && !pathname.startsWith("/api/auth/") && !isSameOrigin(req)) {
    return NextResponse.json({ error: "Origine de la requête refusée" }, { status: 403 });
  }

  // 3. Limitation des requêtes, par utilisateur connecté ou par IP
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonyme";
  const id = req.auth?.user?.id ?? req.auth?.user?.email ?? ip;
  const name = limitNameFor(pathname, req.method);
  const r = await rateLimit(name, id);
  if (!r.success) {
    const retry = Math.max(1, Math.ceil((r.reset - Date.now()) / 1000));
    return NextResponse.json(
      { error: `Trop de requêtes. Réessayez dans ${retry} s.`, code: "RATE_LIMITED" },
      {
        status: 429,
        headers: {
          "Retry-After": String(retry),
          "X-RateLimit-Limit": String(r.limit),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  const res = NextResponse.next();
  res.headers.set("X-RateLimit-Limit", String(r.limit));
  res.headers.set("X-RateLimit-Remaining", String(r.remaining));
  return res;
});

export const config = {
  // Runtime Node.js (stable depuis Next 15.5) : compatible avec le client Upstash et jose
  runtime: "nodejs",
  matcher: ["/dashboard/:path*", "/api/:path*"],
};
