const { jidNormalizedUser } = require('@whiskeysockets/baileys');
const { getSetting, setSetting } = require('./orderService');

async function saveContact(sock, target, name) {
  const jid = jidNormalizedUser(String(target || ''));
  const fullName = String(name || '').trim();

  if (!/^\d+@(lid|s\.whatsapp\.net)$/.test(jid)) {
    throw new Error('Kontak harus berasal dari chat pribadi.');
  }

  if (!fullName || fullName.length > 100 || /[\x00-\x1f\x7f]/.test(fullName)) {
    throw new Error('Nama kontak tidak valid.');
  }

  const ownJids = [sock.user?.id, sock.user?.lid]
    .filter(Boolean).map(jidNormalizedUser);

  if (ownJids.includes(jid)) {
    throw new Error('Tidak dapat menyimpan nomor sendiri.');
  }

  const mapping = sock.signalRepository?.lidMapping;
  const isLid = jid.endsWith('@lid');

  const pnJid = isLid
    ? jidNormalizedUser(await mapping?.getPNForLID(jid) || '')
    : jid;

  if (!/^\d+@s\.whatsapp\.net$/.test(pnJid)) {
    throw new Error('Nomor kontak belum dapat diverifikasi.');
  }

  if (ownJids.includes(pnJid)) {
    throw new Error('Tidak dapat menyimpan nomor sendiri.');
  }

  const contact = {
    fullName,
    firstName: fullName.split(/\s+/)[0],
    pnJid,
    saveOnPrimaryAddressbook: true
  };

  if (isLid) contact.lidJid = jid;

  await sock.addOrEditContact(jid, contact);

  return { name: fullName, number: pnJid.split('@')[0] };
}

function autoContactEnabled() {
  return getSetting('auto_contact', 'off') === 'on';
}

function setAutoContact(enabled) {
  setSetting('auto_contact', enabled ? 'on' : 'off');
}

module.exports = {
  saveContact,
  autoContactEnabled,
  setAutoContact
};
