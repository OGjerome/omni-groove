import { describe, expect, it } from "vitest";
import { safeFilename, toCSV, toJSON, toM3U, type FilePlaylist } from "@/lib/playlist-file";

const playlist: FilePlaylist = {
  title: "Été 2026",
  description: null,
  tracks: [
    {
      title: "Get Lucky",
      artist: "Daft Punk",
      album: "Random Access Memories",
      duration: 248,
      isrc: "USQX91300809",
      links: [
        { platform: "SPOTIFY", url: "https://open.spotify.com/track/abc" },
        { platform: "DEEZER", url: "https://www.deezer.com/track/66609426" },
      ],
    },
    {
      title: "=HYPERLINK(\"x\")",
      artist: "Test, \"guillemets\"",
      album: null,
      duration: 60,
      isrc: "deezer:123",
      links: [{ platform: "DEEZER", url: "https://www.deezer.com/track/123" }],
    },
  ],
};

describe("fichiers de playlist", () => {
  it("génère un M3U étendu", () => {
    const m3u = toM3U(playlist);
    expect(m3u.startsWith("#EXTM3U\n")).toBe(true);
    expect(m3u).toContain("#EXTINF:248,Daft Punk - Get Lucky");
    expect(m3u).toContain("https://open.spotify.com/track/abc");
    // Repli sur Deezer si pas de lien Spotify
    expect(m3u).toContain("https://www.deezer.com/track/123");
  });

  it("échappe le CSV et neutralise les formules", () => {
    const csv = toCSV(playlist);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(`"Test, ""guillemets"""`);
    // Les ISRC de repli ne sont pas exportés
    expect(csv).not.toContain("deezer:123");
  });

  it("génère un JSON lisible", () => {
    const json = JSON.parse(toJSON(playlist));
    expect(json.tracks[0].links).toEqual({
      spotify: "https://open.spotify.com/track/abc",
      deezer: "https://www.deezer.com/track/66609426",
    });
    expect(json.tracks[1].isrc).toBeNull();
  });

  it("produit un nom de fichier sûr", () => {
    expect(safeFilename("Été 2026 / ../hack")).toBe("Ete-2026-hack");
    expect(safeFilename("???")).toBe("playlist");
  });
});
