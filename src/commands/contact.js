const {
  saveContact,
  autoContactEnabled,
  setAutoContact
} = require('../modules/contactService');

function allowed(ctx) {
  return ctx.msg?.key?.fromMe === true &&
    /@(lid|s\.whatsapp\.net)$/.test(ctx.from || '');
}

async function savekontak(ctx) {
  if (!allowed(ctx)) return;

  const name = (ctx.args || []).join(' ').trim();

  if (!name) {
    return ctx.reply('Gunakan: .savekontak Nama Pelanggan');
  }

  try {
    const result = await saveContact(ctx.sock, ctx.from, name);

    return ctx.reply(
      `✅ *KONTAK BERHASIL DIPROSES*\n\n` +
      `Nama: ${result.name}\n` +
      `Nomor: +${result.number}\n\n` +
      `Silakan periksa kontak di WhatsApp.`
    );
  } catch (err) {
    console.error('[SAVE CONTACT ERROR]', err.message);
    return ctx.reply('Gagal menyimpan kontak: ' + err.message);
  }
}

async function autokontak(ctx) {
  if (!allowed(ctx)) return;

  const mode = String(ctx.args?.[0] || 'status').toLowerCase();

  if (mode === 'on' || mode === 'off') {
    setAutoContact(mode === 'on');
    return ctx.reply(`✅ Auto Save Contact: ${mode.toUpperCase()}`);
  }

  return ctx.reply(
    `📇 *AUTO SAVE CONTACT*\n\n` +
    `Status: ${autoContactEnabled() ? 'ON' : 'OFF'}\n\n` +
    `.autokontak on\n` +
    `.autokontak off\n` +
    `.autokontak status`
  );
}

module.exports = { savekontak, autokontak };
