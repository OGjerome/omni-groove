import { beforeEach, describe, expect, it, vi } from "vitest";

const session = { current: null as null | { user: { id?: string; email?: string } } };
const users: Record<string, { id: string; email: string }> = {
  a: { id: "a", email: "a@test.fr" },
  b: { id: "b", email: "b@test.fr" },
};
const playlists: Record<string, { id: string; ownerId: string; isPublic: boolean }> = {
  p1: { id: "p1", ownerId: "a", isPublic: false },
};

vi.mock("@/auth", () => ({ auth: async () => session.current }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: async ({ where }: { where: { id?: string; email?: string } }) =>
        Object.values(users).find((u) => u.id === where.id || u.email === where.email) ?? null,
    },
    playlist: {
      findUnique: async ({ where }: { where: { id: string } }) => playlists[where.id] ?? null,
    },
  },
}));

const { requirePlaylistOwner } = await import("@/lib/authz");

describe("contrôle d'accès aux playlists", () => {
  beforeEach(() => {
    session.current = null;
  });

  it("401 sans session", async () => {
    await expect(requirePlaylistOwner("p1")).rejects.toMatchObject({ status: 401 });
  });

  it("autorise la personne propriétaire", async () => {
    session.current = { user: { id: "a" } };
    await expect(requirePlaylistOwner("p1")).resolves.toMatchObject({ playlist: { id: "p1" } });
  });

  it("403 quand B tente d'accéder (ou d'exporter) la playlist privée de A", async () => {
    session.current = { user: { id: "b" } };
    await expect(requirePlaylistOwner("p1")).rejects.toMatchObject({ status: 403 });
  });

  it("404 pour une playlist inexistante", async () => {
    session.current = { user: { id: "a" } };
    await expect(requirePlaylistOwner("nope")).rejects.toMatchObject({ status: 404 });
  });

  it("retrouve l'utilisateur par email pour les anciennes sessions", async () => {
    session.current = { user: { email: "a@test.fr" } };
    await expect(requirePlaylistOwner("p1")).resolves.toBeTruthy();
  });
});
