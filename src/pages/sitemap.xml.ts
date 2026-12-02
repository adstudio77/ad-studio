import type { APIRoute } from 'astro';

const pages = ['/', '/mentions-legales', '/conditions-generales', '/politique-de-confidentialite'];

export const GET: APIRoute = ({ site }) => {
  const base = (site ?? new URL('https://ad-studio-chi.vercel.app')).origin;
  const today = new Date().toISOString().slice(0, 10);
  const urls = pages
    .map((p) => `  <url><loc>${base}${p}</loc><lastmod>${today}</lastmod><priority>${p === '/' ? '1.0' : '0.3'}</priority></url>`)
    .join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
  );
};
