/**
 * Catalogue des plateformes, utilisable côté client comme côté serveur.
 * L'activation réelle (clés présentes) est calculée côté serveur dans
 * lib/providers/index.ts et exposée par GET /api/platforms.
 */

export const PLATFORM_CODES = [
  "SPOTIFY",
  "DEEZER",
  "TIDAL",
  "APPLE_MUSIC",
  "YOUTUBE_MUSIC",
  "SOUNDCLOUD",
] as const;

export type PlatformCode = (typeof PLATFORM_CODES)[number];

export interface PlatformInfo {
  code: PlatformCode;
  name: string;
  icon: string;
  color: string;
  /** Niveau d'intégration : correspondance réelle des morceaux, ou simple lien de recherche */
  level: "full" | "match" | "search-link";
  /** Lien de recherche sur la plateforme (repli quand le morceau n'a pas de lien direct) */
  searchUrl: (q: string) => string;
}

const enc = encodeURIComponent;

export const PLATFORMS: Record<PlatformCode, PlatformInfo> = {
  SPOTIFY: {
    code: "SPOTIFY",
    name: "Spotify",
    icon: "/spotify.png",
    color: "#1DB954",
    level: "full",
    searchUrl: (q) => `https://open.spotify.com/search/${enc(q)}`,
  },
  DEEZER: {
    code: "DEEZER",
    name: "Deezer",
    icon: "/deezer.jpg",
    color: "#A238FF",
    level: "match",
    searchUrl: (q) => `https://www.deezer.com/search/${enc(q)}`,
  },
  TIDAL: {
    code: "TIDAL",
    name: "Tidal",
    icon: "/tidal.svg",
    color: "#33FFEE",
    level: "full",
    searchUrl: (q) => `https://tidal.com/search?q=${enc(q)}`,
  },
  APPLE_MUSIC: {
    code: "APPLE_MUSIC",
    name: "Apple Music",
    icon: "/apple-music.png",
    color: "#FA2D48",
    level: "full",
    searchUrl: (q) => `https://music.apple.com/fr/search?term=${enc(q)}`,
  },
  YOUTUBE_MUSIC: {
    code: "YOUTUBE_MUSIC",
    name: "YouTube Music",
    icon: "/youtube-music.png",
    color: "#FF0000",
    level: "search-link",
    searchUrl: (q) => `https://music.youtube.com/search?q=${enc(q)}`,
  },
  SOUNDCLOUD: {
    code: "SOUNDCLOUD",
    name: "SoundCloud",
    icon: "/soundcloud.webp",
    color: "#FF5500",
    level: "search-link",
    searchUrl: (q) => `https://soundcloud.com/search/sounds?q=${enc(q)}`,
  },
};

/** Plateformes pour lesquelles on calcule une disponibilité réelle (lien direct). */
export const MATCHED_PLATFORMS: PlatformCode[] = ["SPOTIFY", "DEEZER", "TIDAL", "APPLE_MUSIC"];

/** Page song.link qui résout un lien Spotify/Deezer vers toutes les plateformes. */
export function songLinkUrl(sourceUrl: string) {
  return `https://song.link/${sourceUrl}`;
}

/** État d'activation renvoyé par /api/platforms */
export interface PlatformStatus {
  code: PlatformCode;
  /** Correspondance des morceaux active */
  matching: boolean;
  /** Export d'une playlist sur le compte de l'utilisateur possible */
  export: boolean;
  /** Compte lié (pour les plateformes à OAuth côté serveur) */
  connected: boolean;
  /** Explication affichée quand une fonction n'est pas disponible */
  note?: string;
}
