import { defineConfig } from 'astro/config';

// ⚠️ Quand vous aurez votre nom de domaine (ex. https://adstudio-serris.fr),
// remplacez uniquement cette ligne : canonical, sitemap et robots.txt suivront.
export default defineConfig({
  site: 'https://ad-studio-chi.vercel.app',
  trailingSlash: 'never',
  build: { format: 'file' },
});
