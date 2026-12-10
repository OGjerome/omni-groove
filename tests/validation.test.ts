import { describe, expect, it } from "vitest";
import { playlistCreateSchema, playlistUpdateSchema, trackInputSchema } from "@/lib/validation";
import { trackKey } from "@/lib/tracks";

const track = {
  title: "Get Lucky",
  artist: "Daft Punk",
  album: "RAM",
  duration: "4:08",
  cover: "/spotify.png",
  spotifyId: "2Foc5Q5nqNiosCNqttzHof",
  isrc: "usqx91300809",
};

describe("validation", () => {
  it("accepte un morceau valide et normalise l'ISRC", () => {
    const t = trackInputSchema.parse(track);
    expect(t.isrc).toBe("USQX91300809");
    expect(t.cover).toBeNull(); // image locale ignorée
  });
  it("refuse un morceau sans identifiant de plateforme", () => {
    expect(trackInputSchema.safeParse({ ...track, spotifyId: undefined }).success).toBe(false);
  });
  it("refuse un identifiant Spotify mal formé", () => {
    expect(trackInputSchema.safeParse({ ...track, spotifyId: "../../me" }).success).toBe(false);
  });
  it("limite le titre et le nombre de morceaux", () => {
    expect(playlistCreateSchema.safeParse({ title: "x".repeat(101), tracks: [track] }).success).toBe(false);
    expect(playlistCreateSchema.safeParse({ title: "ok", tracks: Array(501).fill(track) }).success).toBe(false);
    expect(playlistCreateSchema.safeParse({ title: "ok", tracks: [track] }).success).toBe(true);
  });
  it("refuse une modification vide", () => {
    expect(playlistUpdateSchema.safeParse({}).success).toBe(false);
  });
  it("choisit la bonne clé de correspondance", () => {
    expect(trackKey({ isrc: "USQX91300809", spotifyId: "x" })).toBe("USQX91300809");
    expect(trackKey({ spotifyId: "abc" })).toBe("spotify:abc");
    expect(trackKey({ deezerId: "12" })).toBe("deezer:12");
  });
});
