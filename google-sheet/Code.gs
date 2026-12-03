/**
 * AD STUDIO — enregistre chaque demande de devis du site dans ce Google Sheet.
 * À coller dans : Extensions > Apps Script (depuis le Google Sheet), puis
 * Déployer > Nouveau déploiement > Application Web (Exécuter en tant que : Moi ; Accès : Tout le monde).
 */

const ENTETES = ['Date', 'Nom', 'Email', 'Téléphone', 'Service souhaité', 'Message', 'Statut'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!d.name || !d.email) return reponse({ ok: false, error: 'Données manquantes' });

    const feuille = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (feuille.getLastRow() === 0) {
      feuille.appendRow(ENTETES);
      feuille.getRange(1, 1, 1, ENTETES.length).setFontWeight('bold').setBackground('#ffe3d1');
      feuille.setFrozenRows(1);
    }

    feuille.appendRow([
      new Date(),
      texte(d.name),
      texte(d.email),
      texte(d.phone),
      texte(d.service),
      texte(d.message),
      'Nouveau',
    ]);

    // Email d'alerte (seulement quand le site le demande, c.-à-d. tant que Resend n'est pas configuré)
    if (d.notify) {
      MailApp.sendEmail({
        to: Session.getEffectiveUser().getEmail(),
        replyTo: String(d.email),
        subject: ('Demande de devis — ' + d.service + ' — ' + d.name).slice(0, 200),
        body:
          'Nom : ' + d.name + '\n' +
          'Email : ' + d.email + '\n' +
          'Téléphone : ' + (d.phone || '-') + '\n' +
          'Service : ' + d.service + '\n\n' +
          d.message + '\n\n' +
          'Tableur : ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
      });
    }

    return reponse({ ok: true });
  } catch (err) {
    return reponse({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Empêche qu'un texte commençant par = + - @ soit interprété comme une formule.
function texte(v) {
  const s = String(v == null ? '' : v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
