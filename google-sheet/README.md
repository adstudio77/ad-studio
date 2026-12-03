# Tableur des demandes de devis (Google Sheet)

Chaque demande envoyée depuis le formulaire du site ajoute une ligne dans un Google Sheet
(Date, Nom, Email, Téléphone, Service souhaité, Message, Statut). Le fichier s'ouvre dans Google Sheets
et s'exporte en Excel via Fichier > Télécharger > Microsoft Excel (.xlsx).

Mise en place (une seule fois) :
1. Créer un Google Sheet, puis Extensions > Apps Script, coller le contenu de `Code.gs`, enregistrer.
2. Déployer > Nouveau déploiement > type « Application Web » ; Exécuter en tant que « Moi » ;
   Accès « Tout le monde ». Autoriser, puis copier l'URL de l'application Web.
3. Dans Vercel (projet ad-studio) > Settings > Environment Variables : ajouter `SHEET_WEBHOOK_URL`
   avec cette URL, puis redéployer.

Tant que `RESEND_API_KEY` n'est pas configurée, c'est le script du tableur qui envoie l'email d'alerte.
Ne jamais mettre l'URL du script dans le code : le dépôt est public.

État (3 décembre 2026) : tableur « Demandes de devis AD STUDIO » créé dans le Google Drive d'AD STUDIO,
script déployé en application Web, `SHEET_WEBHOOK_URL` ajoutée dans Vercel (Production).
