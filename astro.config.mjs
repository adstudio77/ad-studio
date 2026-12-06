import { defineConfig } from 'astro/config';

// Nom de domaine officiel du site (acheté chez IONOS).
export default defineConfig({
  site: 'https://adstudiovision.com',
  trailingSlash: 'never',
  build: { format: 'file' },
});
