"use client";

import { Bell, Crown, Download, Palette, Save, Shield, Trash2, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { apiFetch } from "@/lib/client";

interface Preferences {
  notifications: { email: boolean; export: boolean; weekly: boolean };
  privacy: { publicByDefault: boolean; shareStats: boolean };
  exportFormat: "m3u" | "csv" | "json";
}

interface Me {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  plan: "FREE" | "PREMIUM";
  createdAt: string;
  lastLoginAt: string | null;
  preferences: Preferences;
}

const card = "bg-gray-900/50 border-violet-500/20 backdrop-blur-sm";
const input = "bg-gray-800/50 border-violet-500/30 text-white focus:border-violet-400 focus:ring-violet-400/20";

function Toggle({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <Label htmlFor={id} className="text-gray-300">
          {label}
        </Label>
        <p className="text-sm text-gray-500">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

export default function Settings() {
  const { data: session } = useSession();
  const [me, setMe] = useState<Me | null>(null);
  const [playlistCount, setPlaylistCount] = useState(0);
  const [name, setName] = useState("");
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);

  useEffect(() => {
    apiFetch<{ user: Me; playlistCount: number }>("/api/me")
      .then((d) => {
        setMe(d.user);
        setName(d.user.name ?? "");
        setPrefs(d.user.preferences);
        setPlaylistCount(d.playlistCount);
      })
      .catch((e) => toast.error(e.message));
  }, []);

  const save = async (key: string, body: object, message: string) => {
    setSaving(key);
    try {
      await apiFetch("/api/me", { method: "PATCH", body: JSON.stringify(body) });
      toast.success(message);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur lors de l'enregistrement");
    } finally {
      setSaving(null);
    }
  };

  const updatePrefs = (next: Preferences) => {
    setPrefs(next);
    save("prefs", { preferences: next }, "Préférences enregistrées");
  };

  const deleteAllPlaylists = async () => {
    try {
      const d = await apiFetch<{ deleted: number }>("/api/playlists", { method: "DELETE" });
      setPlaylistCount(0);
      toast.success(`${d.deleted} playlist(s) supprimée(s)`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    }
  };

  const deleteAccount = async () => {
    try {
      await apiFetch("/api/me", { method: "DELETE" });
      toast.success("Compte supprimé");
      await signOut({ redirectTo: "/" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    }
  };

  const displayName = me?.name ?? session?.user?.name ?? "";
  const initials =
    displayName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "??";

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="relative p-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-white">Paramètres</h1>
          <p className="text-gray-400 mt-2">Gérez votre compte, vos préférences et vos données</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Profil */}
            <Card className={card}>
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <User className="w-5 h-5" /> Profil
                </CardTitle>
                <CardDescription className="text-gray-400">
                  Votre photo et votre email proviennent de Spotify.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center gap-6">
                  <Avatar className="w-20 h-20 border-2 border-violet-500/30">
                    <AvatarImage src={me?.image ?? session?.user?.image ?? ""} alt="" />
                    <AvatarFallback className="bg-gradient-to-r from-violet-500 to-blue-500 text-white text-xl">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="text-sm text-gray-400 space-y-1">
                    <p>
                      Email : <span className="text-white">{me?.email ?? session?.user?.email}</span>
                    </p>
                    {me && <p>Membre depuis le {new Date(me.createdAt).toLocaleDateString("fr-FR")}</p>}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="name" className="text-gray-300">
                    Nom affiché
                  </Label>
                  <Input id="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={input} />
                </div>

                <Button
                  disabled={!name.trim() || saving === "name" || name === (me?.name ?? "")}
                  onClick={async () => {
                    await save("name", { name }, "Nom mis à jour");
                    setMe((m) => (m ? { ...m, name } : m));
                  }}
                  className="bg-gradient-to-r from-violet-500 to-blue-500 hover:from-violet-600 hover:to-blue-600 text-white border-0"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Enregistrer
                </Button>
              </CardContent>
            </Card>

            {/* Sécurité */}
            <Card className={card}>
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Shield className="w-5 h-5" /> Sécurité
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-gray-400 space-y-2">
                <p>
                  OmniGroove ne stocke aucun mot de passe : la connexion est déléguée à Spotify (OAuth 2.0). Les accès
                  Spotify sont chiffrés en base et vous pouvez les révoquer à tout moment depuis{" "}
                  <Link href="/dashboard/platforms" className="text-violet-400 hover:text-violet-300">
                    Plateformes connectées
                  </Link>
                  .
                </p>
              </CardContent>
            </Card>

            {/* Notifications et confidentialité */}
            {prefs && (
              <Card className={card}>
                <CardHeader>
                  <CardTitle className="text-white flex items-center gap-2">
                    <Bell className="w-5 h-5" /> Notifications et confidentialité
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Toggle
                    id="n-email"
                    label="Emails importants"
                    hint="Informations sur votre compte et le service"
                    checked={prefs.notifications.email}
                    onChange={(v) => updatePrefs({ ...prefs, notifications: { ...prefs.notifications, email: v } })}
                  />
                  <Toggle
                    id="n-export"
                    label="Confirmation d'export"
                    hint="Être averti quand un export se termine"
                    checked={prefs.notifications.export}
                    onChange={(v) => updatePrefs({ ...prefs, notifications: { ...prefs.notifications, export: v } })}
                  />
                  <Toggle
                    id="n-weekly"
                    label="Résumé hebdomadaire"
                    hint="Un récapitulatif de vos playlists"
                    checked={prefs.notifications.weekly}
                    onChange={(v) => updatePrefs({ ...prefs, notifications: { ...prefs.notifications, weekly: v } })}
                  />
                  <Toggle
                    id="p-public"
                    label="Playlists publiques par défaut"
                    hint="Les nouvelles playlists seront accessibles par lien"
                    checked={prefs.privacy.publicByDefault}
                    onChange={(v) => updatePrefs({ ...prefs, privacy: { ...prefs.privacy, publicByDefault: v } })}
                  />
                  <Toggle
                    id="p-stats"
                    label="Statistiques anonymes"
                    hint="Aider à améliorer le service (désactivé par défaut)"
                    checked={prefs.privacy.shareStats}
                    onChange={(v) => updatePrefs({ ...prefs, privacy: { ...prefs.privacy, shareStats: v } })}
                  />
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            {/* Abonnement */}
            <Card className={card}>
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Crown className="w-5 h-5 text-yellow-400" /> Abonnement
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <Badge className="bg-gray-500/20 text-gray-300 border-gray-500/30">
                  {me?.plan === "PREMIUM" ? "Premium" : "Plan gratuit"}
                </Badge>
                <p className="text-gray-400">
                  {playlistCount} playlist(s). L&apos;offre Premium est prévue dans une version ultérieure.
                </p>
              </CardContent>
            </Card>

            {/* Préférences */}
            {prefs && (
              <Card className={card}>
                <CardHeader>
                  <CardTitle className="text-white flex items-center gap-2">
                    <Palette className="w-5 h-5" /> Préférences
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Label className="text-gray-300">Format de fichier par défaut</Label>
                  <Select
                    value={prefs.exportFormat}
                    onValueChange={(v) => updatePrefs({ ...prefs, exportFormat: v as Preferences["exportFormat"] })}
                  >
                    <SelectTrigger className="bg-gray-800/50 border-violet-500/30 text-white" aria-label="Format de fichier par défaut">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-gray-900 border-violet-500/30">
                      <SelectItem value="m3u">M3U (lecteurs audio)</SelectItem>
                      <SelectItem value="csv">CSV (tableur)</SelectItem>
                      <SelectItem value="json">JSON</SelectItem>
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            )}

            {/* Mes données (RGPD) */}
            <Card className={card}>
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Download className="w-5 h-5" /> Mes données
                </CardTitle>
                <CardDescription className="text-gray-400">
                  Droit d&apos;accès et de portabilité (RGPD).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button asChild variant="outline" className="w-full border-violet-500/30 text-violet-400 hover:bg-violet-500/20 hover:text-white bg-transparent">
                  <a href="/api/me/export" download>
                    <Download className="w-4 h-4 mr-2" /> Télécharger mes données
                  </a>
                </Button>
                <Link href="/confidentialite" className="block text-center text-xs text-gray-500 hover:text-gray-300">
                  Politique de confidentialité
                </Link>
              </CardContent>
            </Card>

            {/* Zone dangereuse */}
            <Card className="bg-red-900/20 border-red-500/30 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-red-400 flex items-center gap-2">
                  <Trash2 className="w-5 h-5" /> Zone dangereuse
                </CardTitle>
                <CardDescription className="text-red-300/70">Actions irréversibles</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button
                  variant="outline"
                  disabled={playlistCount === 0}
                  onClick={() => setDeleteAllOpen(true)}
                  className="w-full border-red-500/30 text-red-400 hover:bg-red-500/20 hover:text-red-300 bg-transparent"
                >
                  Supprimer toutes les playlists
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setDeleteAccountOpen(true)}
                  className="w-full border-red-500/30 text-red-400 hover:bg-red-500/20 hover:text-red-300 bg-transparent"
                >
                  Supprimer le compte
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleteAllOpen}
        onOpenChange={setDeleteAllOpen}
        title="Supprimer toutes les playlists ?"
        description={`Vos ${playlistCount} playlist(s) seront définitivement supprimées d'OmniGroove. Les playlists déjà exportées sur Spotify ne sont pas touchées.`}
        confirmLabel="Supprimer tout"
        onConfirm={deleteAllPlaylists}
      />
      <ConfirmDialog
        open={deleteAccountOpen}
        onOpenChange={setDeleteAccountOpen}
        title="Supprimer le compte ?"
        description="Votre compte, vos playlists et vos accès Spotify enregistrés seront définitivement effacés. Pensez à télécharger vos données avant."
        confirmLabel="Supprimer le compte"
        confirmWord="SUPPRIMER"
        onConfirm={deleteAccount}
      />
    </div>
  );
}
