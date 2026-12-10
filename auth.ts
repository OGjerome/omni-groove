import NextAuth from "next-auth";
import type { Account } from "next-auth";
import { authConfig } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { encryptOrNull } from "@/lib/crypto";

async function refreshSpotifyToken(refreshToken: string) {
  const clientId = process.env.AUTH_SPOTIFY_ID!;
  const clientSecret = process.env.AUTH_SPOTIFY_SECRET!;
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to refresh Spotify token");
  }

  return response.json() as Promise<{
    access_token: string;
    expires_in: number;
    refresh_token?: string;
  }>;
}

/**
 * Crée (ou met à jour) l'utilisateur en base dès la connexion et enregistre
 * le compte OAuth lié, avec des tokens chiffrés au repos.
 */
async function persistLogin(
  profile: { email: string; name?: string | null; image?: string | null },
  account: Account
) {
  const now = new Date();
  const user = await prisma.user.upsert({
    where: { email: profile.email },
    update: { lastLoginAt: now, image: profile.image ?? undefined },
    create: {
      email: profile.email,
      name: profile.name ?? null,
      image: profile.image ?? null,
      lastLoginAt: now,
    },
  });

  const tokens = {
    access_token: encryptOrNull(account.access_token),
    refresh_token: encryptOrNull(account.refresh_token),
    expires_at: account.expires_at ?? null,
    scope: account.scope ?? null,
  };

  await prisma.account.upsert({
    where: {
      provider_providerAccountId: {
        provider: account.provider,
        providerAccountId: account.providerAccountId,
      },
    },
    update: { userId: user.id, ...tokens },
    create: {
      userId: user.id,
      type: account.type,
      provider: account.provider,
      providerAccountId: account.providerAccountId,
      ...tokens,
    },
  });

  return user;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, account, user }) {
      // Premier login : créer l'utilisateur en base et stocker le token
      if (account?.access_token) {
        const email = user?.email ?? token.email;
        if (email) {
          try {
            const dbUser = await persistLogin(
              { email, name: user?.name ?? token.name, image: user?.image ?? token.picture },
              account
            );
            token.userId = dbUser.id;
          } catch (err) {
            console.error("Impossible d'enregistrer l'utilisateur à la connexion:", err);
          }
        }
        token.provider = account.provider;
        token.providerAccountId = account.providerAccountId;
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.expiresAt = account.expires_at
          ? account.expires_at * 1000
          : Date.now() + 3600 * 1000;
        delete token.error;
        return token;
      }

      // Token encore valide (avec 60s de marge)
      if (Date.now() < (token.expiresAt as number) - 60_000) {
        return token;
      }

      // Token expiré : on tente le refresh
      if (!token.refreshToken) return token;

      try {
        const refreshed = await refreshSpotifyToken(token.refreshToken as string);
        token.accessToken = refreshed.access_token;
        token.expiresAt = Date.now() + refreshed.expires_in * 1000;
        if (refreshed.refresh_token) {
          token.refreshToken = refreshed.refresh_token;
        }
        delete token.error;

        if (token.provider && token.providerAccountId) {
          await prisma.account
            .updateMany({
              where: { provider: token.provider, providerAccountId: token.providerAccountId },
              data: {
                access_token: encryptOrNull(refreshed.access_token),
                ...(refreshed.refresh_token
                  ? { refresh_token: encryptOrNull(refreshed.refresh_token) }
                  : {}),
                expires_at: Math.floor(token.expiresAt / 1000),
              },
            })
            .catch((err) => console.error("Mise à jour du compte OAuth impossible:", err));
        }
      } catch (err) {
        console.error("Spotify token refresh failed:", err);
        token.error = "RefreshTokenError";
      }

      return token;
    },
  },
});
