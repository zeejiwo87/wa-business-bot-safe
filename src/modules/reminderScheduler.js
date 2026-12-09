const db = require('../db');
const config = require('../config');
const moment = require('moment-timezone');
const { formatAmount } = require('./reminderForm');

const TZ = 'Asia/Jakarta';
let running = false;

async function processReminders(sock) {
  if (running) return;
  running = true;

  try {
    const rows = db.prepare(`
      SELECT * FROM payment_reminders
      WHERE status = 'pending'
      AND remind_at <= ?
      ORDER BY remind_at ASC
      LIMIT 10
    `).all(Date.now());

    for (const row of rows) {
      const now = Date.now();

      const claimed = db.prepare(`
        UPDATE payment_reminders
        SET status = 'sending', updated_at = ?
        WHERE id = ? AND status = 'pending'
      `).run(now, row.id);

      if (!claimed.changes) continue;

      try {
        const text =
          `🔔 *PENGINGAT PEMBAYARAN*\n\n` +
          `Halo Kak ${row.customer_name}!\n\n` +
          `Kami ingin mengingatkan tagihan berikut:\n\n` +
          `Produk: ${row.product}\n` +
          `Durasi: ${row.duration}\n` +
          `Tagihan: ${formatAmount(row.amount, row.currency)}\n` +
          `Jatuh tempo: ${moment(row.due_at).tz(TZ).format('DD-MM-YYYY')}\n\n` +
          `Jika sudah melakukan pembayaran, silakan konfirmasi kepada admin.\n\n` +
          `Terima kasih atas kepercayaan Kakak. 🙏\n\n` +
          `*${config.botName}*\n` +
          `🌐 ${config.website}`;

        const sent = await sock.sendMessage(row.customer_jid, { text });

        if (!sent?.key?.id) {
          throw new Error('ID pesan tidak tersedia');
        }

        db.prepare(`
          UPDATE payment_reminders
          SET status = 'sent', sent_at = ?, updated_at = ?
          WHERE id = ? AND status = 'sending'
        `).run(Date.now(), Date.now(), row.id);

        console.log('[REMINDER SENT]', row.id, sent.key.id);

      } catch (err) {
        db.prepare(`
          UPDATE payment_reminders
          SET status = 'failed', last_error = ?, updated_at = ?
          WHERE id = ? AND status = 'sending'
        `).run(String(err.message).slice(0, 500), Date.now(), row.id);

        console.error('[REMINDER ERROR]', row.id, err.message);
      }
    }
  } finally {
    running = false;
  }
}

module.exports = { processReminders };
