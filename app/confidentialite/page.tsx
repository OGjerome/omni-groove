import type { Metadata } from "next";
import Link from "next/link";
import { Contact, LegalPage } from "@/components/legal-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Politique de confidentialité – OmniGroove" };

export default function ConfidentialitePage() {
  return (
    <LegalPage title="Politique de confidentialité" updated={SITE.updatedAt}>
      <p>
        Cette page explique quelles données personnelles OmniGroove traite, pourquoi, combien de temps et quels sont
        vos droits, conformément au Règlement général sur la protection des données (RGPD).
      </p>

      <h2>Responsable du traitement</h2>
      <p>
        {SITE.publisher}. Contact : <Contact />.
      </p>

      <h2>Données collectées</h2>
      <table>
        <thead>
          <tr>
            <th>Donnée</th>
            <th>Origine</th>
            <th>Finalité</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Email, nom, photo de profil</td>
            <td>Votre compte Spotify, à la connexion</td>
            <td>Identifier votre compte</td>
          </tr>
          <tr>
            <td>Identifiant Spotify et jetons d&apos;accès (chiffrés)</td>
            <td>Spotify (OAuth 2.0)</td>
            <td>Rechercher des morceaux et exporter vos playlists sur votre compte</td>
          </tr>
          <tr>
            <td>Identifiant TIDAL et jetons d&apos;accès (chiffrés), si vous liez TIDAL</td>
            <td>TIDAL (OAuth 2.1)</td>
            <td>Exporter vos playlists sur votre compte TIDAL</td>
          </tr>
          <tr>
            <td>Playlists, morceaux, liens de partage, historique des exports</td>
            <td>Vous</td>
            <td>Fournir le service</td>
          </tr>
          <tr>
            <td>Préférences, date de dernière connexion</td>
            <td>Vous, l&apos;application</td>
            <td>Personnaliser le service, supprimer les comptes inactifs</td>
          </tr>
          <tr>
            <td>Journaux techniques (adresse IP, requêtes)</td>
            <td>Hébergeur</td>
            <td>Sécurité, limitation des abus, diagnostic</td>
          </tr>
        </tbody>
      </table>
      <p>OmniGroove ne stocke aucun mot de passe et ne vend aucune donnée.</p>

      <h2>Base légale</h2>
      <ul>
        <li>Exécution du service que vous demandez (art. 6.1.b RGPD) pour le compte, les playlists et les exports.</li>
        <li>Intérêt légitime (art. 6.1.f) pour la sécurité et la limitation des abus.</li>
        <li>Consentement (art. 6.1.a) pour les options facultatives, comme les statistiques anonymes.</li>
      </ul>

      <h2>Durée de conservation</h2>
      <ul>
        <li>
          Les comptes sans connexion depuis {SITE.retentionMonths} mois sont supprimés automatiquement, avec leurs
          playlists.
        </li>
        <li>Les données sont supprimées immédiatement si vous supprimez votre compte.</li>
        <li>Les journaux techniques sont conservés selon la politique de l&apos;hébergeur (quelques jours).</li>
      </ul>

      <h2>Destinataires et sous-traitants</h2>
      <ul>
        <li>Vercel (hébergement de l&apos;application et de la base de données) : {SITE.host}.</li>
        <li>Spotify : uniquement les appels que vous déclenchez (recherche, création de playlist sur votre compte).</li>
        <li>
          Deezer, Apple (recherche iTunes) et TIDAL : reçoivent des recherches de morceaux et des codes ISRC, sans
          aucune donnée vous concernant.
        </li>
        <li>
          TIDAL, si vous liez votre compte : les jetons d&apos;accès sont chiffrés en base et servent uniquement à créer
          les playlists que vous exportez. Vous pouvez délier TIDAL dans Plateformes.
        </li>
        <li>
          Apple Music, si vous exportez vers Apple Music : l&apos;autorisation est donnée dans votre navigateur et le
          jeton n&apos;est pas conservé par OmniGroove.
        </li>
      </ul>
      <p>
        Certains de ces prestataires sont situés hors de l&apos;Union européenne ; les transferts sont encadrés par
        les clauses contractuelles types de la Commission européenne ou le Data Privacy Framework.
      </p>

      <h2>Sécurité</h2>
      <ul>
        <li>Connexion chiffrée (HTTPS) et session signée et chiffrée (JWT).</li>
        <li>Jetons Spotify chiffrés en base (AES-256-GCM).</li>
        <li>Contrôle d&apos;accès sur chaque playlist, limitation du nombre de requêtes, protection CSRF.</li>
      </ul>

      <h2>Vos droits</h2>
      <p>
        Vous pouvez à tout moment, depuis <Link href="/dashboard/settings">Paramètres</Link> :
      </p>
      <ul>
        <li>télécharger toutes vos données (droit d&apos;accès et de portabilité) ;</li>
        <li>modifier votre nom affiché (droit de rectification) ;</li>
        <li>supprimer vos playlists ou votre compte (droit à l&apos;effacement) ;</li>
        <li>
          révoquer l&apos;accès d&apos;OmniGroove à Spotify sur{" "}
          <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noopener noreferrer">
            spotify.com/account/apps
          </a>
          .
        </li>
      </ul>
      <p>
        Pour toute autre demande (opposition, limitation), écrivez à <Contact />. Vous pouvez aussi saisir la CNIL
        (<a href="https://www.cnil.fr/fr/plaintes" target="_blank" rel="noopener noreferrer">cnil.fr/fr/plaintes</a>).
      </p>

      <h2>Cookies</h2>
      <p>
        OmniGroove n&apos;utilise que des cookies strictement nécessaires (session de connexion, protection CSRF).
        Aucun cookie publicitaire ni de mesure d&apos;audience tierce n&apos;est déposé : aucun consentement
        n&apos;est donc requis.
      </p>
    </LegalPage>
  );
}
