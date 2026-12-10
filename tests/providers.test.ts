import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("Apple Music sans clé (iTunes Search)", () => {
  it("renvoie le lien du morceau correspondant et ignore les reprises", async () => {
    fetchMock.mockResolvedValueOnce(
      json({
        results: [
          { trackId: 1, trackName: "Get Lucky", artistName: "Karaoke Stars", trackTimeMillis: 248000, trackViewUrl: "https://music.apple.com/fr/x/1?i=1" },
          { trackId: 2, trackName: "Get Lucky (feat. Pharrell Williams)", artistName: "Daft Punk", trackTimeMillis: 247000, trackViewUrl: "https://music.apple.com/fr/album/get-lucky/2?i=2&uo=4" },
        ],
      })
    );
    const { findAppleSongApprox } = await import("@/lib/providers/apple");
    const hit = await findAppleSongApprox({ title: "Get Lucky", artist: "Daft Punk", duration: 248 });
    expect(hit).toEqual({ id: "2", url: "https://music.apple.com/fr/album/get-lucky/2" });
    expect(String(fetchMock.mock.calls[0][0])).toContain("itunes.apple.com/search");
  });

  it("ne crée pas de lien sans correspondance sûre", async () => {
    fetchMock.mockResolvedValueOnce(json({ results: [] }));
    const { findAppleSongApprox } = await import("@/lib/providers/apple");
    expect(await findAppleSongApprox({ title: "Inconnu", artist: "Personne", duration: 100 })).toBeNull();
  });
});

describe("TIDAL", () => {
  it("n'est actif qu'avec ses identifiants", async () => {
    const { isTidalConfigured } = await import("@/lib/providers/tidal");
    vi.stubEnv("TIDAL_CLIENT_ID", "");
    expect(isTidalConfigured()).toBe(false);
    vi.stubEnv("TIDAL_CLIENT_ID", "id");
    vi.stubEnv("TIDAL_CLIENT_SECRET", "secret");
    expect(isTidalConfigured()).toBe(true);
  });

  it("retrouve un morceau par ISRC avec un jeton client", async () => {
    vi.stubEnv("TIDAL_CLIENT_ID", "id");
    vi.stubEnv("TIDAL_CLIENT_SECRET", "secret");
    fetchMock
      .mockResolvedValueOnce(json({ access_token: "tok", expires_in: 3600 }))
      .mockResolvedValueOnce(json({ data: [{ id: "123", type: "tracks" }] }));
    const { getTidalTrackByIsrc } = await import("@/lib/providers/tidal");
    expect(await getTidalTrackByIsrc("USQX91300809")).toEqual({
      id: "123",
      url: "https://tidal.com/browse/track/123",
    });
    const [url, init] = fetchMock.mock.calls[1];
    expect(String(url)).toContain("filter%5Bisrc%5D=USQX91300809");
    expect((init as RequestInit).headers).toMatchObject({ Authorization: "Bearer tok" });
  });
});
