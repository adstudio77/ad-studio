// Fonction serveur Vercel : reçoit le formulaire de devis, l'enregistre dans le Google Sheet
// (SHEET_WEBHOOK_URL) et envoie un email via Resend (RESEND_API_KEY).
// Ces deux valeurs secrètes vivent uniquement dans les variables d'environnement Vercel.

const WINDOW_MS = 10 * 60 * 1000; // 10 min
const MAX_PER_WINDOW = 5;
const hits = new Map(); // limitation simple (par instance serverless)

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oneLine = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+()\d\s.-]{6,20}$/;
const SERVICES = [
  'Location Studio Photo',
  'Shooting avec Photographe',
  'Shooting Clé en Main',
  'Location Studio Podcast',
  'Podcast avec Vidéo',
  'Podcast Clé en Main',
  'Réseaux sociaux',
  'Location Espace coworking',
  'Je ne sais pas encore',
];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Méthode non autorisée.' });
  }

  // Même origine uniquement
  const origin = req.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.host) {
        return res.status(403).json({ ok: false, error: 'Origine non autorisée.' });
      }
    } catch {
      return res.status(403).json({ ok: false, error: 'Origine non autorisée.' });
    }
  }

  // Limitation de débit
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    return res.status(429).json({ ok: false, error: 'Trop de tentatives. Réessayez dans quelques minutes.' });
  }
  recent.push(now);
  hits.set(ip, recent);

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  body = body || {};

  // Anti-spam : champ piège (honeypot) + délai minimal de remplissage → on répond "ok" sans rien envoyer
  if (body.website) return res.status(200).json({ ok: true });
  if (!body.t || now - Number(body.t) < 3000) return res.status(200).json({ ok: true });

  const name = oneLine(body.name);
  const email = oneLine(body.email);
  const phone = oneLine(body.phone);
  const service = oneLine(body.service);
  const message = String(body.message ?? '').trim();

  const errors = {};
  if (name.length < 2 || name.length > 100) errors.name = 'Indiquez votre nom.';
  if (!EMAIL_RE.test(email) || email.length > 200) errors.email = 'Adresse email invalide.';
  if (phone && !PHONE_RE.test(phone)) errors.phone = 'Numéro de téléphone invalide.';
  if (!SERVICES.includes(service)) errors.service = 'Choisissez un service.';
  if (message.length < 10 || message.length > 3000) errors.message = 'Décrivez votre projet (10 caractères minimum).';
  if (body.consent !== true) errors.consent = 'Votre accord est nécessaire pour traiter la demande.';
  if (Object.keys(errors).length) return res.status(400).json({ ok: false, errors });

  const key = process.env.RESEND_API_KEY;
  const sheetUrl = process.env.SHEET_WEBHOOK_URL;
  if (!key && !sheetUrl) {
    return res.status(503).json({ ok: false, error: "L'envoi n'est pas encore configuré. Écrivez-nous directement par email." });
  }

  const data = { name, email, phone, service, message };
  // Le tableur (Google Sheet) et l'email partent en parallèle ; la demande est réussie si l'un des deux a marché.
  // Tant que Resend n'est pas configuré, c'est le script du tableur qui envoie l'email d'alerte (notify).
  const [sheetOk, mailOk] = await Promise.all([
    sheetUrl ? saveToSheet(sheetUrl, { ...data, notify: !key }) : false,
    key ? sendEmail(key, data) : false,
  ]);

  if (!sheetOk && !mailOk) {
    return res.status(502).json({ ok: false, error: "Envoi impossible pour le moment. Écrivez-nous directement par email." });
  }
  return res.status(200).json({ ok: true });
}

// Ajoute une ligne dans le Google Sheet via le script Apps Script (voir google-sheet/README.md).
async function saveToSheet(url, data) {
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(data),
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });
    const out = await r.json().catch(() => ({}));
    if (!r.ok || !out.ok) {
      console.error('Sheet error', r.status, JSON.stringify(out).slice(0, 300));
      return false;
    }
    return true;
  } catch (e) {
    console.error('Sheet error', e);
    return false;
  }
}

async function sendEmail(key, { name, email, phone, service, message }) {
  const html = `
    <h2>Nouvelle demande de devis</h2>
    <p><strong>Nom :</strong> ${esc(name)}</p>
    <p><strong>Email :</strong> ${esc(email)}</p>
    <p><strong>Téléphone :</strong> ${esc(phone || '—')}</p>
    <p><strong>Service :</strong> ${esc(service)}</p>
    <p><strong>Projet :</strong><br>${esc(message).replace(/\n/g, '<br>')}</p>`;
  const text = `Nom: ${name}\nEmail: ${email}\nTéléphone: ${phone || '-'}\nService: ${service}\n\n${message}`;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || 'AD STUDIO <onboarding@resend.dev>',
        to: [process.env.CONTACT_TO || 'adstudio77700@gmail.com'],
        reply_to: email,
        subject: `Demande de devis — ${service} — ${name}`.slice(0, 200),
        html,
        text,
      }),
    });
    if (!r.ok) {
      console.error('Resend error', r.status, await r.text());
      return false;
    }
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
}
