// Outil de tri et de retouche, réservé à AD STUDIO : la page n'est envoyée qu'après connexion.
// L'adresse et le mot de passe vivent uniquement dans les variables d'environnement Vercel.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';

const DAYS = 30;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILS = 8;
const COOKIE = '__Host-retouche';
const fails = new Map(); // limitation simple (par instance serverless)
let page;

const sha = (v) => createHash('sha256').update(String(v)).digest();
const same = (a, b) => timingSafeEqual(sha(a), sha(b));
const norm = (v) => String(v ?? '').trim().toLowerCase();

function access() {
  const mail = norm(process.env.RETOUCHE_EMAIL);
  const pass = String(process.env.RETOUCHE_PASSWORD ?? '');
  // changer l'adresse ou le mot de passe déconnecte toutes les sessions
  return mail.includes('@') && pass.length >= 12 ? { mail, pass, key: sha(`retouche\n${mail}\n${pass}`) } : null;
}
const sign = (exp, key) => createHmac('sha256', key).update(`session:${exp}`).digest('base64url');

function signedIn(req, a) {
  const c = String(req.headers.cookie || '').split(/;\s*/).find((v) => v.startsWith(COOKIE + '='));
  const [exp, mac] = c ? c.slice(COOKIE.length + 1).split('.') : [];
  return !!mac && /^\d{13}$/.test(exp) && Number(exp) > Date.now() && same(mac, sign(exp, a.key));
}

const login = (msg = '', ready = true) => `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Connexion – AD STUDIO</title>
<link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@400;600;700&display=swap">
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#fff;color:#231f20;font:16px/1.5 Inter,sans-serif}
form{width:min(400px,100%);display:flex;flex-direction:column;gap:16px}img{width:96px;margin-bottom:12px}h1{font:400 32px/1.05 "Archivo Black","Arial Black",sans-serif;text-transform:uppercase;margin:0}p{margin:0}
label{display:grid;gap:6px;font-weight:600;font-size:14px}input{font:400 16px Inter,sans-serif;color:#231f20;background:#fff;padding:13px 16px;border:1.5px solid #8b8386;border-radius:14px;width:100%}
button{font:700 16px Inter,sans-serif;color:#fff;background:#d91c55;border:0;border-radius:100px;padding:15px;cursor:pointer}button:hover{background:#b91446}:focus-visible{outline:3px solid #ff89a9;outline-offset:2px}.e{color:#b91446;font-weight:700}</style></head>
<body><form method="post" action="/retouche"><img src="/logo.webp" alt="AD STUDIO"><h1>Tri et retouche</h1>${msg ? `<p class="e" role="alert">${msg}</p>` : ''}${ready ? `
<label>Adresse mail<input name="mail" type="email" autocomplete="username" required autofocus></label>
<label>Mot de passe<input name="pass" type="password" autocomplete="current-password" required></label>
<button>Entrer</button>` : ''}</form></body></html>`;

async function fields(req) {
  let b = req.body;
  if (b === undefined) {
    b = '';
    for await (const c of req) { b += c; if (b.length > 4096) break; }
  }
  if (b && typeof b === 'object' && !Buffer.isBuffer(b)) return b;
  return Object.fromEntries(new URLSearchParams(String(b ?? '').slice(0, 4096)));
}

export default async function handler(req, res) {
  const send = (code, html) => { res.statusCode = code; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(req.method === 'HEAD' ? '' : html); };
  const go = (cookie) => { res.statusCode = 303; res.setHeader('Set-Cookie', cookie); res.setHeader('Location', '/retouche'); res.end(); };
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'none'; form-action 'self'");

  const a = access();
  if (!a) return send(503, login("L'accès n'est pas encore configuré.", false));

  if (req.method === 'GET' || req.method === 'HEAD') {
    if (!signedIn(req, a)) return send(200, login());
    page ??= readFileSync(new URL('./_retouche.html', import.meta.url), 'utf8');
    return send(200, page);
  }
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return send(405, login('Méthode non autorisée.')); }

  // Même origine uniquement
  let from = '';
  try { from = new URL(req.headers.origin).host; } catch { /* absente ou invalide */ }
  if (from !== req.headers.host) return send(403, login('Demande refusée. Réessayez depuis cette page.'));

  const f = await fields(req);
  const flags = 'Path=/; HttpOnly; Secure; SameSite=Lax';
  if (f.action === 'sortir') return go(`${COOKIE}=; Max-Age=0; ${flags}`);

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const recent = (fails.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_FAILS) return send(429, login('Trop de tentatives. Réessayez dans dix minutes.'));

  const okMail = same(norm(f.mail), a.mail);
  const okPass = same(String(f.pass ?? ''), a.pass);
  if (!(okMail && okPass)) {
    recent.push(now); fails.set(ip, recent); if (fails.size > 5000) fails.clear();
    await new Promise((r) => setTimeout(r, 700));
    return send(401, login('Adresse mail ou mot de passe incorrect.'));
  }
  fails.delete(ip);
  const exp = String(now + DAYS * 864e5);
  return go(`${COOKIE}=${exp}.${sign(exp, a.key)}; Max-Age=${DAYS * 86400}; ${flags}`);
}
