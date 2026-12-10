"use client";

import { CheckCircle, ExternalLink, Info, Link2, Unlink } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/confirm-dialog";

interface AccountInfo {
  provider: string;
  providerAccountId: string;
  expires_at: number | null;
  updatedAt: string;
}

const FUTURE = [
  { name: "Apple Music", icon: "/apple-music.png" },
  { name: "YouTube Music", icon: "/youtube-music.png" },
  { name: "SoundCloud", icon: "/soundcloud.webp" },
];

export default function Platforms() {
  const { data: session } = useSession();
  const [accounts, setAccounts] = useState<AccountInfo[] | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setAccounts(d.accounts ?? []))
      .catch(() => setAccounts([]));
  }, []);

  const spotifyAccount = accounts?.find((a) => a.provider === "spotify");
  const spotifyConnected = Boolean(session?.accessToken) && session?.error !== "RefreshTokenError";

  const disconnectSpotify = async () => {
    const res = await fetch("/api/me/accounts/spotify", { method: "DELETE" });
    if (!res.ok) {
      toast.error("Impossible de déconnecter Spotify");
      return;
    }
    toast.success("Spotify déconnecté");
    await signOut({ redirectTo: "/" });
  };

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="relative p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Plateformes connectées</h1>
          <p className="text-gray-400 mt-2">
            OmniGroove prend en charge Spotify (connexion et export) et Deezer (recherche et correspondance).
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Spotify */}
          <Card className="bg-gray-900/50 border-green-500/30">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Image src="/spotify.png" alt="" width={40} height={40} className="rounded-full" />
                  <div>
                    <CardTitle className="text-white">Spotify</CardTitle>
                    <CardDescription className="text-gray-400">Connexion, recherche et export de playlists</CardDescription>
                  </div>
                </div>
                {spotifyConnected ? (
                  <Badge className="bg-green-500/20 text-green-300 border-green-500/30">
                    <CheckCircle className="w-3 h-3 mr-1" /> Connecté
                  </Badge>
                ) : (
                  <Badge className="bg-gray-500/20 text-gray-300 border-gray-500/30">Non connecté</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {spotifyAccount && (
                <p className="text-gray-400">
                  Compte Spotify : <span className="text-white">{spotifyAccount.providerAccountId}</span>
                  <br />
                  Dernière mise à jour des accès : {new Date(spotifyAccount.updatedAt).toLocaleString("fr-FR")}
                </p>
              )}
              {session?.error === "RefreshTokenError" && (
                <p className="text-amber-400">Votre session Spotify a expiré. Reconnectez-vous.</p>
              )}
              <div className="flex flex-wrap gap-2">
                {spotifyConnected ? (
                  <Button
                    variant="outline"
                    onClick={() => setConfirmOpen(true)}
                    className="border-red-500/30 text-red-400 hover:bg-red-500/20 bg-transparent"
                  >
                    <Unlink className="w-4 h-4 mr-2" /> Déconnecter
                  </Button>
                ) : (
                  <Button onClick={() => signIn("spotify", { redirectTo: "/dashboard/platforms" })} className="bg-[#1DB954] hover:bg-[#1aa34a] text-white">
                    <Link2 className="w-4 h-4 mr-2" /> Connecter Spotify
                  </Button>
                )}
                <Button asChild variant="ghost" className="text-gray-400 hover:text-white">
                  <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noopener noreferrer">
                    Gérer les accès sur Spotify <ExternalLink className="w-3 h-3 ml-1" />
                  </a>
                </Button>
              </div>
              <p className="text-xs text-gray-500">
                L&apos;application est en mode développement Spotify : seuls les comptes ajoutés par l&apos;équipe
                (5 maximum) peuvent l&apos;utiliser.
              </p>
            </CardContent>
          </Card>

          {/* Deezer */}
          <Card className="bg-gray-900/50 border-purple-500/30">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Image src="/deezer.jpg" alt="" width={40} height={40} className="rounded-full" />
                  <div>
                    <CardTitle className="text-white">Deezer</CardTitle>
                    <CardDescription className="text-gray-400">Recherche et correspondance des morceaux</CardDescription>
                  </div>
                </div>
                <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30">Actif sans connexion</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-gray-400">
              <p>
                La recherche Deezer et la correspondance par ISRC utilisent l&apos;API publique de Deezer : aucune
                connexion n&apos;est nécessaire.
              </p>
              <p className="flex gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                Deezer n&apos;accepte plus la création de nouvelles applications. L&apos;export direct vers votre
                compte Deezer est donc remplacé par des liens « Ouvrir sur Deezer » et des fichiers (M3U, CSV, JSON).
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="bg-gray-900/30 border-gray-700/40">
          <CardHeader>
            <CardTitle className="text-gray-300 text-base">Prochainement</CardTitle>
            <CardDescription className="text-gray-500">Hors du périmètre actuel, prévues dans une version ultérieure.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-6">
            {FUTURE.map((p) => (
              <div key={p.name} className="flex items-center gap-2 opacity-50">
                <Image src={p.icon} alt="" width={24} height={24} className="rounded-full grayscale" />
                <span className="text-gray-400 text-sm">{p.name}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Déconnecter Spotify ?"
        description="Les accès Spotify enregistrés seront supprimés et vous serez déconnecté d'OmniGroove (Spotify est votre moyen de connexion). Vos playlists sont conservées."
        confirmLabel="Déconnecter"
        onConfirm={disconnectSpotify}
      />
    </div>
  );
}
