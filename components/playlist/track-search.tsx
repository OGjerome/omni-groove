"use client";

import Image from "next/image";
import { Music, Plus, Search, CheckCircle } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PlatformIcon } from "@/components/playlist/platform-icon";

export type SearchTrack = {
  id: string;
  isrc?: string | null;
  title: string;
  artist: string;
  album: string;
  duration: string;
  cover: string;
  spotifyId: string | null;
  spotifyUri?: string | null;
  deezerId?: string | null;
  platforms: { spotify: boolean; deezer: boolean; [k: string]: boolean };
};

const FILTERS = [
  ["artist", "Artiste"],
  ["album", "Album"],
  ["genre", "Genre (Spotify)"],
  ["year", "Année (2015 ou 2010-2020)"],
] as const;

type FilterKey = (typeof FILTERS)[number][0];

/**
 * Recherche unifiée Spotify + Deezer avec filtres (artiste, album, genre, année).
 * Utilisée à la création d'une playlist et pour ajouter des morceaux ensuite.
 */
export function TrackSearch({
  onAdd,
  isSelected,
}: {
  onAdd: (track: SearchTrack) => void;
  isSelected: (track: SearchTrack) => boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Record<FilterKey, string>>({
    artist: "",
    album: "",
    genre: "",
    year: "",
  });
  const [platforms, setPlatforms] = useState({ spotify: true, deezer: true });
  const [searched, setSearched] = useState(false);

  const hasFilters = Object.values(filters).some((v) => v.trim());

  const search = async () => {
    if (!query.trim() && !filters.artist.trim() && !filters.album.trim()) {
      setResults([]);
      setError("");
      setWarnings([]);
      setSearched(false);
      return;
    }
    setLoading(true);
    setError("");
    setWarnings([]);
    try {
      const params = new URLSearchParams({ q: query.trim() });
      for (const [k, v] of Object.entries(filters)) if (v.trim()) params.set(k, v.trim());
      const selected = Object.entries(platforms).filter(([, on]) => on).map(([p]) => p);
      if (selected.length) params.set("platforms", selected.join(","));

      const res = await fetch(`/api/search?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur de recherche");
      setResults(data.tracks ?? []);
      setWarnings(data.warnings ?? []);
    } catch (err) {
      setResults([]);
      setError(err instanceof Error ? err.message : "Impossible de lancer la recherche");
    } finally {
      setLoading(false);
      setSearched(true);
    }
  };

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      search();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
          <Input
            placeholder="Rechercher un artiste, titre, album..."
            aria-label="Rechercher des morceaux"
            value={query}
            maxLength={200}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onEnter}
            className="pl-10 bg-gray-800/50 border-violet-500/30 text-white placeholder:text-gray-500 focus:border-violet-400 focus:ring-violet-400/20"
          />
        </div>
        <Button
          onClick={search}
          disabled={loading}
          className="bg-gradient-to-r from-violet-500 to-blue-500 hover:from-violet-600 hover:to-blue-600 text-white border-0"
        >
          {loading ? "..." : "Rechercher"}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-sm">
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className="text-violet-400 hover:text-violet-300"
          aria-expanded={showFilters}
        >
          {showFilters ? "Masquer les filtres" : "Filtres"}
          {hasFilters ? " (actifs)" : ""}
        </button>
        {(["spotify", "deezer"] as const).map((p) => (
          <label key={p} className="flex items-center gap-2 text-gray-300">
            <Switch
              checked={platforms[p]}
              onCheckedChange={(on) => setPlatforms((prev) => ({ ...prev, [p]: on }))}
            />
            {p === "spotify" ? "Spotify" : "Deezer"}
          </label>
        ))}
      </div>

      {showFilters && (
        <div className="grid grid-cols-2 gap-2">
          {FILTERS.map(([key, label]) => (
            <Input
              key={key}
              placeholder={label}
              aria-label={label}
              value={filters[key]}
              maxLength={100}
              onChange={(e) => setFilters((prev) => ({ ...prev, [key]: e.target.value }))}
              onKeyDown={onEnter}
              className="bg-gray-800/50 border-violet-500/30 text-white placeholder:text-gray-500"
            />
          ))}
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}
      {warnings.map((w) => (
        <p key={w} className="text-xs text-amber-400">
          {w}
        </p>
      ))}

      {searched && !error && results.length === 0 && (
        <p className="text-sm text-gray-500">Aucun résultat.</p>
      )}

      {results.length > 0 && (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {results.map((track) => {
            const selected = isSelected(track);
            return (
              <div
                key={track.id}
                className="flex items-center gap-3 p-3 bg-gray-800/30 rounded-lg hover:bg-gray-800/50 transition-colors"
              >
                <div className="w-10 h-10 rounded flex-shrink-0 overflow-hidden bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center">
                  {track.cover?.startsWith("https://") ? (
                    <Image src={track.cover} alt={track.title} width={40} height={40} className="w-full h-full object-cover" />
                  ) : (
                    <Music className="w-5 h-5 text-white" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-white truncate">{track.title}</div>
                  <div className="text-sm text-gray-400 truncate">
                    {track.artist}
                    {track.album ? ` • ${track.album}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <PlatformIcon platform="SPOTIFY" muted={!track.platforms.spotify} />
                  <PlatformIcon platform="DEEZER" muted={!track.platforms.deezer} />
                </div>
                <span className="text-xs text-gray-500 font-mono">{track.duration}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={selected}
                  onClick={() => onAdd(track)}
                  aria-label={selected ? "Déjà ajouté" : `Ajouter ${track.title}`}
                  className="text-violet-400 hover:text-white hover:bg-violet-500/20"
                >
                  {selected ? <CheckCircle className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
