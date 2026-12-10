/** Morceau renvoyé par la recherche unifiée, fusionné par ISRC. */
export interface UnifiedTrack {
  id: string;
  isrc: string | null;
  title: string;
  artist: string;
  album: string;
  duration: string;
  cover: string;
  spotifyId: string | null;
  spotifyUri: string | null;
  deezerId: string | null;
  links: { spotify?: string; deezer?: string };
  platforms: {
    spotify: boolean;
    deezer: boolean;
    youtube: boolean;
    apple: boolean;
    soundcloud: boolean;
  };
}

export interface SearchFilters {
  q: string;
  artist?: string;
  album?: string;
  genre?: string;
  /** "2020" ou "2010-2020" */
  year?: string;
}

export type ProviderId = "spotify" | "deezer";

export interface MusicProvider {
  id: ProviderId;
  search(filters: SearchFilters): Promise<UnifiedTrack[]>;
}
