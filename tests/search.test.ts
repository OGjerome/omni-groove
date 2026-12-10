import { describe, expect, it } from "vitest";
import { buildDeezerQuery, buildSpotifyQuery, mergeByIsrc } from "@/lib/search";
import type { UnifiedTrack } from "@/lib/providers/types";
import type { DeezerTrack } from "@/lib/providers/deezer";

const spotifyTrack = (isrc: string | null, id: string): UnifiedTrack => ({
  id: isrc ?? `spotify:${id}`,
  isrc,
  title: "T",
  artist: "A",
  album: "",
  duration: "1:00",
  cover: "",
  spotifyId: id,
  spotifyUri: `spotify:track:${id}`,
  deezerId: null,
  links: { spotify: `https://open.spotify.com/track/${id}` },
  platforms: { spotify: true, deezer: false, youtube: false, apple: false, soundcloud: false },
});

const deezerTrack = (isrc: string | undefined, id: number): DeezerTrack => ({
  id,
  title: "T",
  isrc,
  link: "",
  duration: 60,
  artist: { id: 1, name: "A" },
  album: { id: 1, title: "B" },
});

describe("requêtes de recherche", () => {
  it("ajoute les filtres Spotify", () => {
    expect(buildSpotifyQuery({ q: "lucky", artist: "Daft Punk", year: "2013", genre: "french house" })).toBe(
      'lucky artist:"Daft Punk" genre:"french house" year:2013'
    );
  });
  it("retire les guillemets injectés", () => {
    expect(buildSpotifyQuery({ q: "", artist: 'a" OR "b' })).toBe('artist:"a OR b"');
  });
  it("construit la recherche avancée Deezer", () => {
    expect(buildDeezerQuery({ q: "lucky" })).toBe("lucky");
    expect(buildDeezerQuery({ q: "lucky", artist: "Daft Punk" })).toBe('artist:"Daft Punk" track:"lucky"');
  });
});

describe("fusion par ISRC", () => {
  it("fusionne un morceau présent sur les deux plateformes", () => {
    const merged = mergeByIsrc([spotifyTrack("USQX91300809", "sp1")], [deezerTrack("USQX91300809", 42)]);
    expect(merged).toHaveLength(1);
    expect(merged[0].platforms).toMatchObject({ spotify: true, deezer: true });
    expect(merged[0].deezerId).toBe("42");
  });
  it("garde les morceaux propres à chaque plateforme", () => {
    const merged = mergeByIsrc([spotifyTrack("AAA111111111", "sp1")], [deezerTrack("BBB222222222", 7), deezerTrack(undefined, 8)]);
    expect(merged).toHaveLength(3);
    expect(merged[1].platforms).toMatchObject({ spotify: false, deezer: true });
    expect(merged[2].id).toBe("deezer:8");
  });
});
