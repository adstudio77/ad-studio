# AD STUDIO — Site vitrine (Astro)

Site vitrine one-page pour AD STUDIO, studio photo/podcast et salle de réunion
à Serris (77).

## Démarrer en local

```bash
npm install
npm run dev
```

Le site est servi sur http://localhost:4321

## Build de production

```bash
npm run build
npm run preview
```

Le dossier `dist/` généré est prêt à héberger (Netlify, Vercel, o2switch, etc.).

## Structure

```
src/
  layouts/Layout.astro     -> squelette HTML + SEO
  components/
    Header.astro            -> nav + logo
    Hero.astro               -> accroche + gros titre
    Marquee.astro            -> bandeau défilant signature
    Services.astro           -> les 8 offres, groupées par pôle
    Studio.astro              -> adresse, distances, carte
    partenaires.astro, projets.astro -> À propos d'Alexia, diaporama
    Contact.astro              -> formulaire de devis
    Footer.astro                -> pied de page
  pages/index.astro          -> assemble toutes les sections
  styles/global.css          -> tokens de couleur, typographies, boutons
public/
  logo.png, logo-blanc.png   -> vos logos fournis
```

## Mise en ligne : à faire une fois (Vercel > Settings > Environment Variables)

| Variable | Rôle | Secret ? |
|---|---|---|
| `RESEND_API_KEY` | Envoi des emails du formulaire (compte gratuit sur resend.com) | OUI, serveur uniquement |
| `CONTACT_TO` | Adresse qui reçoit les devis | non |
| `CONTACT_FROM` | Expéditeur (défaut : `onboarding@resend.dev`) | non |
| `PUBLIC_GA_ID` | Identifiant Google Analytics 4 (`G-XXXXXXXXXX`). Vide = pas de mesure | non (public) |

Aucune clé secrète n'est dans le code : le formulaire appelle `api/contact.js`
(fonction serveur Vercel) qui lit `RESEND_API_KEY`. Après avoir ajouté les
variables, relancez un déploiement (Deployments > Redeploy).

## À compléter

- Pages `mentions-legales`, `conditions-generales`, `politique-de-confidentialite` :
  remplacer les passages surlignés `[À COMPLÉTER …]` (SIRET, forme juridique, etc.).
- `astro.config.mjs` : mettre votre vrai domaine dans `site` quand vous en aurez un.
- Coordonnées : `src/config.ts`.

## Palette & typographie

- Couleurs : `#FF4474` (rose), `#FF89A9` (rose clair), `#FF7E00` (orange),
  `#231F20` (encre), `#000000`, `#FFFFFF` — définies dans
  `src/styles/global.css` (`:root`).
- Typo : Archivo Black (titres), Inter (texte courant), Space Mono (labels/eyebrows).
