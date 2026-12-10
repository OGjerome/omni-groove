import type { Metadata } from "next";
import Link from "next/link";
import { Contact, LegalPage } from "@/components/legal-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Mentions légales – OmniGroove" };

export default function MentionsLegalesPage() {
  return (
    <LegalPage title="Mentions légales" updated={SITE.updatedAt}>
      <h2>Éditeur</h2>
      <p>
        {SITE.publisher}. Contact : <Contact />.
      </p>
      <h2>Hébergement</h2>
      <p>{SITE.host}.</p>
      <h2>Marques</h2>
      <p>
        Spotify et Deezer sont des marques de leurs propriétaires respectifs. OmniGroove n&apos;est ni affilié ni
        approuvé par ces services ; il utilise leurs API publiques conformément à leurs conditions.
      </p>
      <h2>Conditions d&apos;utilisation</h2>
      <ul>
        <li>Le service est fourni gratuitement, en l&apos;état, dans le cadre d&apos;un projet étudiant.</li>
        <li>
          Vous restez responsable des playlists que vous créez et partagez. Une playlist publique est visible par
          toute personne disposant de son lien.
        </li>
        <li>
          Les fonctions Spotify dépendent de l&apos;API Spotify : en mode développement, seuls les comptes autorisés
          par l&apos;équipe peuvent se connecter.
        </li>
      </ul>
      <h2>Données personnelles</h2>
      <p>
        Voir la <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>
    </LegalPage>
  );
}
