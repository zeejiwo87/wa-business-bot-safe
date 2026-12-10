const { jidNormalizedUser } = require('@whiskeysockets/baileys');
const { normalizePhone } = require('./reminderForm');

async function resolveCustomerJid(sock, senderJid, phone) {
  const sender = jidNormalizedUser(String(senderJid || ''));
  if (!phone) {
    if (!/^\d+@(lid|s\.whatsapp\.net)$/.test(sender)) {
      throw new Error('Identitas chat pribadi tidak valid.');
    }

    return sender;
  }

  const number = normalizePhone(phone);
  const expected = number + '@s.whatsapp.net';

  if (sender.endsWith('@s.whatsapp.net')) {
    if (sender !== expected) {
      throw new Error('Nomor pada form berbeda dengan nomor pengirim.');
    }

    return sender;
  }

  if (sender.endsWith('@lid')) {
    const mapping = sock.signalRepository?.lidMapping;

    if (!mapping) {
      throw new Error('Pemetaan identitas WhatsApp belum tersedia.');
    }

    const pn = await mapping.getPNForLID(sender);

    if (pn) {
      if (jidNormalizedUser(pn) !== expected) {
        throw new Error('Nomor pada form tidak sesuai dengan pengirim.');
      }

      return sender;
    }

    const lid = await mapping.getLIDForPN(expected);

    if (lid && jidNormalizedUser(lid) === sender) {
      return sender;
    }

    throw new Error('Nomor pelanggan belum dapat diverifikasi. Reminder tidak disimpan.');
  }

  throw new Error('Reminder hanya mendukung chat pribadi.');
}

module.exports = { resolveCustomerJid };
