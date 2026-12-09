const db = require('../db');
const { isOwner } = require('../utils/format');
const { jidNormalizedUser } = require('@whiskeysockets/baileys');
const { formatAmount } = require('../modules/reminderForm');

async function updateReminder(ctx, status) {
  if (!isOwner(ctx.msg)) return;
  if (!/@(lid|s\.whatsapp\.net)$/.test(ctx.from || '')) return;

  const chat = jidNormalizedUser(ctx.from);
  const targets = new Set([chat]);
  const mapping = ctx.sock.signalRepository?.lidMapping;

  try {
    if (mapping) {
      const alternate = chat.endsWith('@lid')
        ? await mapping.getPNForLID(chat)
        : await mapping.getLIDForPN(chat);

      if (alternate) {
        targets.add(jidNormalizedUser(alternate));
      }
    }
  } catch (err) {
    console.warn('[REMINDER IDENTITY]', err.message);
  }

  const jids = [...targets];
  const placeholders = jids.map(() => '?').join(',');

  const rows = db.prepare(`
    SELECT * FROM payment_reminders
    WHERE customer_jid IN (${placeholders})
    AND status NOT IN ('paid', 'cancelled', 'sending')
    ORDER BY id ASC
  `).all(...jids);

  if (!rows.length) {
    return ctx.reply('Tidak ada reminder aktif untuk pelanggan ini.');
  }

  let row;
  const input = ctx.args?.[0];

  if (input) {
    const id = Number(input);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return ctx.reply('ID reminder tidak valid.');
    }

    row = rows.find(r => r.id === id);

    if (!row) {
      return ctx.reply('ID reminder tidak ditemukan pada chat pelanggan ini.');
    }
  } else if (rows.length === 1) {
    row = rows[0];
  } else {
    const command = status === 'paid' ? '.lunas' : '.reminderdel';

    const list = rows.map(r =>
      `#${r.id} - ${r.product}\n` +
      `${formatAmount(r.amount, r.currency)}\n` +
      `Ketik: ${command} ${r.id}`
    ).join('\n\n');

    return ctx.reply(
      '*PELANGGAN MEMILIKI BEBERAPA TAGIHAN*\n\n' +
      list + '\n\nSilakan pilih ID yang sesuai.'
    );
  }

  const result = db.prepare(`
    UPDATE payment_reminders
    SET status = ?, updated_at = ?
    WHERE id = ?
    AND status NOT IN ('paid', 'cancelled', 'sending')
  `).run(status, Date.now(), row.id);

  if (!result.changes) {
    return ctx.reply('Status reminder sudah berubah. Silakan periksa kembali.');
  }

  return ctx.reply(
    `${status === 'paid' ? '✅ PEMBAYARAN LUNAS' : '❌ REMINDER DIBATALKAN'}\n\n` +
    `ID: #${row.id}\n` +
    `Pelanggan: ${row.customer_name}\n` +
    `Produk: ${row.product}\n` +
    `Nominal: ${formatAmount(row.amount, row.currency)}\n\n` +
    `Pengingat pembayaran dihentikan.`
  );
}

async function lunas(ctx) {
  return updateReminder(ctx, 'paid');
}

async function reminderdel(ctx) {
  return updateReminder(ctx, 'cancelled');
}

module.exports = { lunas, reminderdel };
