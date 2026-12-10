import type { Metadata } from "next";
import Link from "next/link";
import { Contact, LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Aide – OmniGroove" };

export default function AidePage() {
  return (
    <LegalPage title="Manuel utilisateur">
      <p>OmniGroove vous permet de créer une playlist à partir de Spotify et de Deezer, puis de l&apos;exporter.</p>

      <h2>1. Se connecter</h2>
      <p>
        Cliquez sur « Se connecter avec Spotify » et acceptez les autorisations demandées. OmniGroove ne vous demande
        aucun mot de passe. Pendant la phase de test, votre compte Spotify doit avoir été ajouté par l&apos;équipe.
      </p>

      <h2>2. Créer une playlist</h2>
      <ul>
        <li>Menu « Créer une playlist » : donnez un titre et, si vous voulez, une description.</li>
        <li>
          Cherchez des morceaux dans la barre de recherche. Les résultats viennent de Spotify et de Deezer ; les
          pastilles indiquent sur quelle plateforme chaque morceau est disponible.
        </li>
        <li>« Filtres » permet de préciser l&apos;artiste, l&apos;album, le genre (Spotify) ou l&apos;année.</li>
        <li>Ajoutez les morceaux avec « + », puis « Sauvegarder ».</li>
      </ul>

      <h2>3. Modifier une playlist</h2>
      <p>
        Ouvrez la playlist : « Modifier » change le titre, la description et la visibilité ; « Ajouter des
        morceaux » ouvre la recherche ; les flèches changent l&apos;ordre ; la corbeille retire un morceau.
      </p>

      <h2>4. Partager</h2>
      <p>
        Rendez la playlist publique puis cliquez sur « Partager » : le lien est copié. Toute personne qui a le lien
        peut voir la playlist sans compte. « Régénérer le lien de partage » désactive l&apos;ancien lien.
      </p>

      <h2>5. Exporter</h2>
      <ul>
        <li>
          <strong>Spotify</strong> : « Exporter vers Spotify » crée la playlist (privée) sur votre compte. Les morceaux
          trouvés seulement sur Deezer sont recherchés sur Spotify par leur code ISRC.
        </li>
        <li>
          <strong>Deezer</strong> : Deezer n&apos;accepte plus de nouvelles applications, l&apos;export direct est
          donc impossible. Utilisez « Ouvrir sur Deezer » (liste des liens) ou le fichier CSV.
        </li>
        <li>
          <strong>Fichier</strong> : M3U pour les lecteurs audio (VLC…), CSV pour un tableur, JSON pour les
          développeurs.
        </li>
      </ul>

      <h2>6. Statistiques</h2>
      <p>
        Le menu « Statistiques » montre la part de vos morceaux disponibles sur chaque plateforme, le taux de
        correspondance Spotify ↔ Deezer et la part de playlists exportées.
      </p>

      <h2>7. Vos données</h2>
      <p>
        Dans « Paramètres », vous pouvez télécharger vos données, supprimer toutes vos playlists ou supprimer votre
        compte. Voir aussi la <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>

      <h2>Limites connues</h2>
      <ul>
        <li>La recherche Spotify renvoie au plus 10 résultats par requête (limite de Spotify).</li>
        <li>Le filtre genre ne s&apos;applique qu&apos;à Spotify.</li>
        <li>Si Spotify ou Deezer est indisponible, les résultats de l&apos;autre plateforme restent affichés.</li>
      </ul>

      <h2 id="contact">Contact et support</h2>
      <p>
        Une question, un bug ? Écrivez à <Contact />.
      </p>
    </LegalPage>
  );
}
