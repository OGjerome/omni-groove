import type { NextAuthConfig } from "next-auth";
import Spotify from "next-auth/providers/spotify";

/**
 * Configuration NextAuth sans accès base de données, utilisable dans le
 * middleware (runtime edge). Les callbacks qui touchent la base sont dans auth.ts.
 */
export const SPOTIFY_SCOPES = [
  "user-read-email",
  "user-read-private",
  "playlist-read-private",
  "playlist-read-collaborative",
  "playlist-modify-private",
  "playlist-modify-public",
];

export const authConfig = {
  trustHost: true,
  pages: { signIn: "/" },
  providers: [
    Spotify({
      authorization:
        "https://accounts.spotify.com/authorize?" +
        new URLSearchParams({
          scope: SPOTIFY_SCOPES.join(" "),
          show_dialog: "true",
        }).toString(),
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (typeof token.userId === "string") session.user.id = token.userId;
      session.accessToken = typeof token.accessToken === "string" ? token.accessToken : undefined;
      session.error = token.error;
      return session;
    },
  },
} satisfies NextAuthConfig;
