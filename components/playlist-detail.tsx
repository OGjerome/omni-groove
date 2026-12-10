"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  FileDown,
  Globe,
  Link2,
  Lock,
  MoreHorizontal,
  Music,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  XCircle,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PlatformIcon } from "@/components/playlist/platform-icon";
import { PlatformAvailability } from "@/components/playlist/platform-availability";
import { TrackSearch, type SearchTrack } from "@/components/playlist/track-search";
import { apiFetch } from "@/lib/client";
import { MATCHED_PLATFORMS, PLATFORMS, songLinkUrl, type PlatformCode } from "@/lib/platforms";
import { usePlatforms } from "@/lib/use-platforms";
import { authorizeAppleMusic } from "@/lib/musickit";

interface PlatformLink {
  id: string;
  platform: string;
  externalId: string;
  url: string;
  matchType?: string;
}

interface TrackData {
  id: string;
  isrc: string;
  title: string;
  artist: string;
  album: string | null;
  duration: number; // en secondes
  imageUrl: string | null;
  links: PlatformLink[];
}

interface TrackInPlaylist {
  position: number;
  track: TrackData;
}

interface PlaylistExport {
  id: string;
  platform: string;
  externalUrl: string | null;
  createdAt: string;
}

interface PlaylistData {
  id: string;
  title: string;
  description: string | null;
  isPublic: boolean;
  shareToken: string;
  ownerId: string;
  owner: { name: string | null; image: string | null };
  tracks: TrackInPlaylist[];
  exports: PlaylistExport[];
  createdAt: string;
  updatedAt: string;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function formatTotalDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${mins}min` : `${mins}min`;
}

const linkOf = (t: TrackData, platform: string) => t.links.find((l) => l.platform === platform);

const outlineBtn =
  "border-violet-500/30 text-violet-400 hover:bg-violet-500/20 hover:text-white bg-transparent";

export default function PlaylistDetail({ playlistId }: { playlistId: string }) {
  const router = useRouter();
  const [playlist, setPlaylist] = useState<PlaylistData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState({ title: "", description: "", isPublic: false });
  const [addOpen, setAddOpen] = useState(false);
  const [deezerOpen, setDeezerOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [regenOpen, setRegenOpen] = useState(false);
  const { get: platformStatus, matched } = usePlatforms();

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ playlist: PlaylistData }>(`/api/playlists/${playlistId}`);
      setPlaylist(data.playlist);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de chargement");
    } finally {
      setIsLoading(false);
    }
  }, [playlistId]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Une erreur est survenue");
    } finally {
      setBusy(null);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Music className="w-12 h-12 text-violet-400 mx-auto animate-pulse" />
          <p className="text-gray-400">Chargement de la playlist...</p>
        </div>
      </div>
    );
  }

  if (error || !playlist) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center space-y-4">
          <XCircle className="w-12 h-12 text-red-400 mx-auto" />
          <p className="text-gray-400">{error || "Playlist introuvable"}</p>
          <Button variant="outline" onClick={() => router.push("/dashboard")} className={outlineBtn}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Retour au dashboard
          </Button>
        </div>
      </div>
    );
  }

  const shareUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/share/${playlist.shareToken}`;
  const cover = playlist.tracks.find((t) => t.track.imageUrl)?.track.imageUrl ?? null;
  const totalDuration = playlist.tracks.reduce((acc, t) => acc + t.track.duration, 0);
  const lastExports = (["SPOTIFY", "TIDAL", "APPLE_MUSIC"] as PlatformCode[])
    .map((p) => playlist.exports?.find((e) => e.platform === p))
    .filter((e): e is PlaylistExport => Boolean(e));
  const shownPlatforms = MATCHED_PLATFORMS.filter((p) => matched.includes(p));
  const deezerTracks = playlist.tracks.filter((t) => linkOf(t.track, "DEEZER"));

  const q = searchQuery.trim().toLowerCase();
  const filteredTracks = q
    ? playlist.tracks.filter(
        (t) =>
          t.track.title.toLowerCase().includes(q) ||
          t.track.artist.toLowerCase().includes(q) ||
          (t.track.album ?? "").toLowerCase().includes(q)
      )
    : playlist.tracks;

  // --- Actions ---

  const openEdit = () => {
    setEdit({
      title: playlist.title,
      description: playlist.description ?? "",
      isPublic: playlist.isPublic,
    });
    setEditOpen(true);
  };

  const saveEdit = () =>
    run("edit", async () => {
      await apiFetch(`/api/playlists/${playlist.id}`, {
        method: "PATCH",
        body: JSON.stringify(edit),
      });
      setEditOpen(false);
      toast.success("Playlist mise à jour");
      await load();
    });

  const handleShare = () =>
    run("share", async () => {
      if (!playlist.isPublic) {
        toast.info("Rendez la playlist publique pour que le lien fonctionne.", {
          action: {
            label: "Rendre publique",
            onClick: () =>
              run("share", async () => {
                await apiFetch(`/api/playlists/${playlist.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({ isPublic: true }),
                });
                await navigator.clipboard.writeText(shareUrl);
                toast.success("Playlist publique, lien copié");
                await load();
              }),
          },
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Lien de partage copié");
    });

  const regenerateLink = async () => {
    await run("regen", async () => {
      await apiFetch(`/api/playlists/${playlist.id}/share/regenerate`, { method: "POST" });
      toast.success("Nouveau lien généré. L'ancien ne fonctionne plus.");
      await load();
    });
  };

  const exportTo = (target: "spotify" | "tidal" | "apple-music") =>
    run(`export-${target}`, async () => {
      let appleUserToken: string | undefined;
      if (target === "apple-music") appleUserToken = await authorizeAppleMusic();
      const data = await apiFetch<{ url: string | null; warning?: string }>(`/api/export/${target}`, {
        method: "POST",
        body: JSON.stringify({ playlistId: playlist.id, appleUserToken }),
      });
      const name = target === "spotify" ? "Spotify" : target === "tidal" ? "TIDAL" : "Apple Music";
      if (data.warning) toast.warning(data.warning);
      toast.success(
        target === "apple-music" ? "Playlist ajoutée à votre bibliothèque Apple Music" : `Playlist exportée vers ${name}`,
        data.url ? { action: { label: "Ouvrir", onClick: () => window.open(data.url!, "_blank", "noopener") } } : undefined
      );
      await load();
    });

  const handleExport = () => exportTo("spotify");

  const completeMatches = () =>
    run("match", async () => {
      await apiFetch(`/api/playlists/${playlist.id}/match`, { method: "POST" });
      toast.success("Correspondances mises à jour");
      await load();
    });

  const handleDelete = async () => {
    await run("delete", async () => {
      await apiFetch(`/api/playlists/${playlist.id}`, { method: "DELETE" });
      toast.success("Playlist supprimée");
      router.push("/dashboard");
    });
  };

  const addTrack = (track: SearchTrack) =>
    run("add", async () => {
      const data = await apiFetch<{ added: number }>(`/api/playlists/${playlist.id}/tracks`, {
        method: "POST",
        body: JSON.stringify({ tracks: [track] }),
      });
      toast.success(data.added ? `« ${track.title} » ajouté` : "Ce morceau est déjà dans la playlist");
      await load();
    });

  const removeTrack = (t: TrackData) =>
    run(`rm-${t.id}`, async () => {
      await apiFetch(`/api/playlists/${playlist.id}/tracks/${t.id}`, { method: "DELETE" });
      toast.success(`« ${t.title} » retiré`);
      await load();
    });

  const moveTrack = (index: number, delta: -1 | 1) =>
    run("order", async () => {
      const ids = playlist.tracks.map((t) => t.track.id);
      const target = index + delta;
      if (target < 0 || target >= ids.length) return;
      [ids[index], ids[target]] = [ids[target], ids[index]];
      // Mise à jour optimiste
      setPlaylist({
        ...playlist,
        tracks: ids.map((id, position) => ({
          position,
          track: playlist.tracks.find((t) => t.track.id === id)!.track,
        })),
      });
      await apiFetch(`/api/playlists/${playlist.id}/tracks/order`, {
        method: "PUT",
        body: JSON.stringify({ trackIds: ids }),
      });
    });

  const download = (format: "m3u" | "csv" | "json") => {
    window.location.href = `/api/playlists/${playlist.id}/download?format=${format}`;
  };

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl"></div>
      </div>

      <div className="relative">
        {/* Header */}
        <div className="bg-gradient-to-b from-violet-900/20 to-gray-950 border-b border-violet-500/20">
          <div className="p-6">
            <Button variant="ghost" className="text-gray-400 hover:text-white mb-6" onClick={() => router.push("/dashboard")}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Retour aux playlists
            </Button>

            <div className="flex flex-col md:flex-row items-start gap-6">
              <div className="w-48 h-48 rounded-md flex items-center justify-center overflow-hidden bg-gradient-to-br from-violet-500 to-blue-500 shrink-0">
                {cover ? (
                  <Image src={cover} alt={playlist.title} width={192} height={192} className="w-full h-full object-cover rounded-md" />
                ) : (
                  <Music className="w-16 h-16 text-white" />
                )}
              </div>

              <div className="flex-1 space-y-4">
                <div>
                  <div className="flex flex-wrap gap-2 mb-2">
                    <Badge className="bg-violet-500/20 text-violet-300 border-violet-500/30">
                      {playlist.isPublic ? (
                        <><Globe className="w-3 h-3 mr-1" /> Playlist publique</>
                      ) : (
                        <><Lock className="w-3 h-3 mr-1" /> Playlist privée</>
                      )}
                    </Badge>
                    {lastExports.map((e) => (
                      <Badge key={e.id} className="bg-green-500/15 text-green-300 border-green-500/30">
                        Exportée sur {PLATFORMS[e.platform as PlatformCode]?.name ?? e.platform} le{" "}
                        {new Date(e.createdAt).toLocaleDateString("fr-FR")}
                      </Badge>
                    ))}
                  </div>
                  <h1 className="text-4xl font-bold text-white mb-2">{playlist.title}</h1>
                  <p className="text-gray-400">
                    {playlist.owner.name ? `Créée par ${playlist.owner.name}` : "Ma playlist"} •{" "}
                    {playlist.tracks.length} morceaux, {formatTotalDuration(totalDuration)}
                  </p>
                  {playlist.description && <p className="text-gray-500 text-sm mt-1">{playlist.description}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    size="lg"
                    onClick={handleExport}
                    disabled={busy === "export-spotify" || playlist.tracks.length === 0}
                    className="bg-[#1DB954] hover:bg-[#1aa34a] text-white border-0"
                  >
                    <PlatformIcon platform="SPOTIFY" size={18} />
                    <span className="ml-2">{busy === "export-spotify" ? "Export..." : "Exporter vers Spotify"}</span>
                  </Button>
                  <Button size="lg" variant="outline" onClick={handleShare} className={outlineBtn}>
                    <Share2 className="w-5 h-5 mr-2" />
                    Partager
                  </Button>
                  <Button size="lg" variant="outline" onClick={openEdit} className={outlineBtn}>
                    <Edit3 className="w-5 h-5 mr-2" />
                    Modifier
                  </Button>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="lg" className={outlineBtn} aria-label="Plus d'actions">
                        <MoreHorizontal className="w-5 h-5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="bg-gray-900/95 backdrop-blur-xl border-violet-500/30">
                      <DropdownMenuItem onClick={() => setDeezerOpen(true)} className="text-gray-300 hover:text-white hover:bg-violet-500/20 cursor-pointer">
                        <ExternalLink className="mr-2 h-4 w-4" />
                        Ouvrir sur Deezer
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setRegenOpen(true)} className="text-gray-300 hover:text-white hover:bg-violet-500/20 cursor-pointer">
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Régénérer le lien de partage
                      </DropdownMenuItem>
                      <DropdownMenuSeparator className="bg-violet-500/30" />
                      {(["m3u", "csv", "json"] as const).map((f) => (
                        <DropdownMenuItem key={f} onClick={() => download(f)} className="text-gray-300 hover:text-white hover:bg-violet-500/20 cursor-pointer">
                          <FileDown className="mr-2 h-4 w-4" />
                          Télécharger en {f.toUpperCase()}
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator className="bg-violet-500/30" />
                      <DropdownMenuItem onClick={() => setDeleteOpen(true)} className="text-red-400 hover:text-red-300 hover:bg-red-500/20 cursor-pointer">
                        <Trash2 className="mr-2 h-4 w-4" />
                        Supprimer
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
              <Input
                placeholder="Rechercher dans cette playlist..."
                aria-label="Rechercher dans cette playlist"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-gray-900/50 border-violet-500/30 text-white placeholder:text-gray-500 w-80"
              />
            </div>
            <Button variant="outline" onClick={() => setAddOpen(true)} className={outlineBtn}>
              <Plus className="w-4 h-4 mr-2" />
              Ajouter des morceaux
            </Button>
          </div>

          <Card className="bg-gray-900/50 border-violet-500/20 backdrop-blur-sm">
            <CardContent className="p-0">
              {filteredTracks.length === 0 ? (
                <div className="text-center py-12">
                  <Music className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-400">{q ? "Aucun résultat" : "Aucun morceau dans cette playlist"}</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="border-violet-500/20 hover:bg-transparent">
                      <TableHead className="text-gray-400 w-10">#</TableHead>
                      <TableHead className="text-gray-400">Titre</TableHead>
                      <TableHead className="text-gray-400">Album</TableHead>
                      <TableHead className="text-gray-400">Plateformes</TableHead>
                      <TableHead className="text-gray-400 text-right">
                        <Clock className="w-4 h-4 ml-auto" aria-label="Durée" />
                      </TableHead>
                      <TableHead className="w-28 text-right text-gray-400">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTracks.map((tip) => {
                      const index = playlist.tracks.findIndex((t) => t.track.id === tip.track.id);
                      const sp = linkOf(tip.track, "SPOTIFY");
                      const dz = linkOf(tip.track, "DEEZER");
                      return (
                        <TableRow key={tip.track.id} className="border-violet-500/10 hover:bg-violet-500/5 group">
                          <TableCell className="text-gray-400 font-mono text-sm">{index + 1}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-md flex items-center justify-center overflow-hidden bg-gradient-to-br from-violet-500 to-blue-500 shrink-0">
                                {tip.track.imageUrl ? (
                                  <Image src={tip.track.imageUrl} alt={tip.track.title} width={40} height={40} className="w-full h-full object-cover rounded-md" />
                                ) : (
                                  <Music className="w-5 h-5 text-white" />
                                )}
                              </div>
                              <div>
                                <div className="font-medium text-white">{tip.track.title}</div>
                                <div className="text-sm text-gray-400">{tip.track.artist}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-gray-400">{tip.track.album || "—"}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {shownPlatforms.map((code) => {
                                const link = linkOf(tip.track, code);
                                return link ? (
                                  <a
                                    key={code}
                                    href={link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Ouvrir sur ${PLATFORMS[code].name}${link.matchType === "approx" ? " (correspondance approximative)" : ""}`}
                                    className={link.matchType === "approx" ? "opacity-80" : ""}
                                  >
                                    <PlatformIcon platform={code} size={20} />
                                  </a>
                                ) : (
                                  <PlatformIcon key={code} platform={code} size={20} muted />
                                );
                              })}
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm" className="px-1 text-gray-500 hover:text-white" aria-label="Écouter sur d'autres plateformes">
                                    <MoreHorizontal className="w-4 h-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent className="bg-gray-900/95 backdrop-blur-xl border-violet-500/30">
                                  {(["YOUTUBE_MUSIC", "SOUNDCLOUD", ...MATCHED_PLATFORMS.filter((c) => !linkOf(tip.track, c))] as PlatformCode[]).map((code) => (
                                    <DropdownMenuItem key={code} asChild className="text-gray-300 hover:text-white hover:bg-violet-500/20">
                                      <a href={PLATFORMS[code].searchUrl(`${tip.track.artist} ${tip.track.title}`)} target="_blank" rel="noopener noreferrer">
                                        <PlatformIcon platform={code} />
                                        <span className="ml-2">Chercher sur {PLATFORMS[code].name}</span>
                                      </a>
                                    </DropdownMenuItem>
                                  ))}
                                  {(sp ?? dz) && (
                                    <DropdownMenuItem asChild className="text-gray-300 hover:text-white hover:bg-violet-500/20">
                                      <a href={songLinkUrl((sp ?? dz)!.url)} target="_blank" rel="noopener noreferrer">
                                        <Link2 className="h-4 w-4" />
                                        <span className="ml-2">Toutes les plateformes (song.link)</span>
                                      </a>
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </TableCell>
                          <TableCell className="text-gray-400 text-right font-mono text-sm">
                            {formatDuration(tip.track.duration)}
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1">
                              <Button variant="ghost" size="sm" aria-label="Monter" disabled={index === 0 || !!q || busy === "order"} onClick={() => moveTrack(index, -1)} className="text-gray-400 hover:text-white px-2">
                                <ArrowUp className="w-4 h-4" />
                              </Button>
                              <Button variant="ghost" size="sm" aria-label="Descendre" disabled={index === playlist.tracks.length - 1 || !!q || busy === "order"} onClick={() => moveTrack(index, 1)} className="text-gray-400 hover:text-white px-2">
                                <ArrowDown className="w-4 h-4" />
                              </Button>
                              <Button variant="ghost" size="sm" aria-label={`Retirer ${tip.track.title}`} disabled={busy === `rm-${tip.track.id}`} onClick={() => removeTrack(tip.track)} className="text-red-400 hover:text-red-300 px-2">
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="bg-gray-900/50 border-violet-500/20 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Disponibilité par plateforme</CardTitle>
              </CardHeader>
              <CardContent>
                <PlatformAvailability tracks={playlist.tracks.map((t) => t.track)} platforms={shownPlatforms} />
                <Button variant="ghost" size="sm" onClick={completeMatches} disabled={busy === "match"} className="mt-3 w-full text-violet-400 hover:text-white">
                  <RefreshCw className={`w-4 h-4 mr-2 ${busy === "match" ? "animate-spin" : ""}`} />
                  Rechercher les morceaux manquants sur les autres plateformes
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-gray-900/50 border-violet-500/20 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Options d&apos;export</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button onClick={handleExport} disabled={busy === "export-spotify" || playlist.tracks.length === 0} className="w-full bg-[#1DB954] hover:bg-[#1aa34a] text-white border-0">
                  <PlatformIcon platform="SPOTIFY" />
                  <span className="ml-2">{busy === "export-spotify" ? "Export..." : "Créer la playlist sur Spotify"}</span>
                </Button>
                {platformStatus("TIDAL")?.export &&
                  (platformStatus("TIDAL")?.connected ? (
                    <Button onClick={() => exportTo("tidal")} disabled={busy === "export-tidal" || playlist.tracks.length === 0} className="w-full bg-black hover:bg-gray-900 text-white border border-gray-700">
                      <PlatformIcon platform="TIDAL" />
                      <span className="ml-2">{busy === "export-tidal" ? "Export..." : "Créer la playlist sur TIDAL"}</span>
                    </Button>
                  ) : (
                    <Button asChild variant="outline" className={`w-full ${outlineBtn}`}>
                      <a href="/api/connect/tidal">
                        <PlatformIcon platform="TIDAL" />
                        <span className="ml-2">Connecter TIDAL pour exporter</span>
                      </a>
                    </Button>
                  ))}
                {platformStatus("APPLE_MUSIC")?.export && (
                  <Button onClick={() => exportTo("apple-music")} disabled={busy === "export-apple-music" || playlist.tracks.length === 0} className="w-full bg-[#FA2D48] hover:bg-[#e0283f] text-white border-0">
                    <PlatformIcon platform="APPLE_MUSIC" />
                    <span className="ml-2">{busy === "export-apple-music" ? "Export..." : "Ajouter à Apple Music"}</span>
                  </Button>
                )}
                <Button onClick={() => setDeezerOpen(true)} variant="outline" className={`w-full ${outlineBtn}`}>
                  <PlatformIcon platform="DEEZER" />
                  <span className="ml-2">Ouvrir les morceaux sur Deezer ({deezerTracks.length})</span>
                </Button>
                <div className="grid grid-cols-3 gap-2">
                  {(["m3u", "csv", "json"] as const).map((f) => (
                    <Button key={f} variant="outline" onClick={() => download(f)} className={outlineBtn}>
                      <Download className="w-4 h-4 mr-1" />
                      {f.toUpperCase()}
                    </Button>
                  ))}
                </div>
                <p className="text-xs text-gray-500">
                  Deezer, YouTube Music et SoundCloud : liens et fichiers (M3U, CSV, JSON), leurs API ne permettent pas
                  l&apos;export direct pour une application comme OmniGroove.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Modifier la playlist */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="bg-gray-900/95 backdrop-blur-xl border-violet-500/30">
          <DialogHeader>
            <DialogTitle className="text-white">Modifier la playlist</DialogTitle>
            <DialogDescription className="text-gray-400">Titre, description et visibilité.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-title" className="text-gray-300">Titre</Label>
              <Input id="edit-title" maxLength={100} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} className="bg-gray-800/50 border-violet-500/30 text-white" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-desc" className="text-gray-300">Description</Label>
              <Textarea id="edit-desc" maxLength={500} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} className="bg-gray-800/50 border-violet-500/30 text-white" />
            </div>
            <label className="flex items-center justify-between text-gray-300">
              Playlist publique (accessible par lien)
              <Switch checked={edit.isPublic} onCheckedChange={(v) => setEdit({ ...edit, isPublic: v })} />
            </label>
          </div>
          <DialogFooter>
            <Button disabled={!edit.title.trim() || busy === "edit"} onClick={saveEdit} className="bg-gradient-to-r from-violet-500 to-blue-500 text-white border-0">
              {busy === "edit" ? "..." : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ajouter des morceaux */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="bg-gray-900/95 backdrop-blur-xl border-violet-500/30 max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-white">Ajouter des morceaux</DialogTitle>
            <DialogDescription className="text-gray-400">Recherche sur Spotify et Deezer.</DialogDescription>
          </DialogHeader>
          <TrackSearch
            onAdd={addTrack}
            isSelected={(t) =>
              playlist.tracks.some(
                (p) =>
                  (t.isrc && p.track.isrc === t.isrc) ||
                  (t.spotifyId && linkOf(p.track, "SPOTIFY")?.externalId === t.spotifyId) ||
                  (t.deezerId && linkOf(p.track, "DEEZER")?.externalId === t.deezerId)
              )
            }
          />
        </DialogContent>
      </Dialog>

      {/* Liens Deezer */}
      <Dialog open={deezerOpen} onOpenChange={setDeezerOpen}>
        <DialogContent className="bg-gray-900/95 backdrop-blur-xl border-violet-500/30 max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-white">Écouter sur Deezer</DialogTitle>
            <DialogDescription className="text-gray-400">
              {deezerTracks.length}/{playlist.tracks.length} morceaux trouvés sur Deezer. Pour recréer la playlist
              sur votre compte Deezer, ouvrez les liens ou importez le fichier CSV.
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-80 overflow-y-auto space-y-1">
            {playlist.tracks.map(({ track }) => {
              const dz = linkOf(track, "DEEZER");
              return (
                <li key={track.id} className="flex items-center justify-between gap-2 text-sm py-1">
                  <span className={dz ? "text-gray-200" : "text-gray-600 line-through"}>
                    {track.artist} – {track.title}
                  </span>
                  {dz && (
                    <a href={dz.url} target="_blank" rel="noopener noreferrer" className="text-violet-400 hover:text-violet-300 flex items-center gap-1">
                      <Link2 className="w-3 h-3" /> Ouvrir
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => download("csv")} className={outlineBtn}>
              <Download className="w-4 h-4 mr-2" /> Télécharger le CSV
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Supprimer la playlist ?"
        description={`« ${playlist.title} » sera définitivement supprimée. Les playlists déjà exportées sur Spotify ne sont pas touchées.`}
        confirmLabel="Supprimer"
        onConfirm={handleDelete}
      />
      <ConfirmDialog
        open={regenOpen}
        onOpenChange={setRegenOpen}
        title="Régénérer le lien de partage ?"
        description="Un nouveau lien sera créé et l'ancien cessera de fonctionner pour les personnes qui l'ont reçu."
        confirmLabel="Régénérer"
        destructive={false}
        onConfirm={regenerateLink}
      />
    </div>
  );
}
