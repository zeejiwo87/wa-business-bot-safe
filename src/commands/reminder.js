const db = require('../db');
const config = require('../config');
const moment = require('moment-timezone');
const { isOwner } = require('../utils/format');
const { formatAmount } = require('../modules/reminderForm');
const { activateReminder } = require('../modules/reminderActivation');

const TZ = 'Asia/Jakarta';

async function reminder(ctx) {
  if (!isOwner(ctx.msg)) return;
  if (!/@(s\.whatsapp\.net|lid)$/.test(ctx.from || '')) return;

  const mode = String(ctx.args?.[0] || '').toLowerCase();

  if (mode === 'save') {
    if (ctx.msg?.key?.fromMe !== true) return;
    return activateReminder(ctx, { saveCustomerContact: true });
  }

  if (!mode) {
    return activateReminder(ctx);
  }

  if (mode === 'list') {
    const rows = db.prepare(`
      SELECT * FROM payment_reminders
      WHERE status NOT IN ('paid', 'cancelled')
      ORDER BY remind_at ASC
      LIMIT 20
    `).all();

    if (!rows.length) {
      return ctx.reply('Tidak ada reminder aktif.');
    }

    const text = rows.map(r =>
      `ID: #${r.id}\n` +
      `Pelanggan: ${r.customer_name}\n` +
      `Produk: ${r.product}\n` +
      `Durasi: ${r.duration}\n` +
      `Tagihan: ${formatAmount(r.amount, r.currency)}\n` +
      `Jatuh tempo: ${moment(r.due_at).tz(TZ).format('DD-MM-YYYY')}\n` +
      `Status: ${r.status.toUpperCase()}`
    ).join('\n\n');

    return ctx.reply(
      '*DAFTAR PAYMENT REMINDER (MAKS. 20)*\n\n' +
      text + '\n\n' + config.website
    );
  }

  if (['info', 'paid', 'del'].includes(mode)) {
    const id = Number(ctx.args?.[1]);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return ctx.reply('Masukkan ID reminder yang valid.');
    }

    if (mode === 'info') {
      const row = db.prepare(`
        SELECT * FROM payment_reminders WHERE id = ?
      `).get(id);

      if (!row) {
        return ctx.reply('Reminder tidak ditemukan.');
      }

      return ctx.reply(
        `*DETAIL REMINDER #${row.id}*\n\n` +
        `Pelanggan: ${row.customer_name}\n` +
        `Produk: ${row.product}\n` +
        `Durasi: ${row.duration}\n` +
        `Tagihan: ${formatAmount(row.amount, row.currency)}\n` +
        `Jatuh tempo: ${moment(row.due_at).tz(TZ).format('DD-MM-YYYY')}\n` +
        `Pengingat: ${moment(row.remind_at).tz(TZ).format('DD-MM-YYYY HH:mm')} WIB\n` +
        `Status: ${row.status.toUpperCase()}`
      );
    }

    const status = mode === 'paid' ? 'paid' : 'cancelled';

    const result = db.prepare(`
      UPDATE payment_reminders
      SET status = ?, updated_at = ?
      WHERE id = ?
      AND status NOT IN ('paid', 'cancelled', 'sending')
    `).run(status, Date.now(), id);

    return ctx.reply(
      result.changes
        ? `Reminder #${id} berhasil ${mode === 'paid' ? 'ditandai lunas' : 'dibatalkan'}.`
        : 'Reminder tidak ditemukan, sedang dikirim, atau sudah ditutup.'
    );
  }

  return ctx.reply(
    '*PAYMENT REMINDER CATALOG.ID*\n\n' +
    '.form7 / .form30 - tampilkan template\n' +
    '.reminder - reply form pelanggan\n' +
    '.reminder save - aktifkan dan simpan kontak\n' +
    '.reminder list - daftar pengingat\n' +
    '.reminder info ID - detail pengingat\n' +
    '.lunas [ID] - tandai lunas\n' +
    '.reminderdel [ID] - batalkan pengingat\n\n' +
    config.website
  );
}

module.exports = reminder;
