const { saveContact } = require('../modules/contactService');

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

module.exports = { savekontak };
