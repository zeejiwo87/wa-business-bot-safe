const db = require('../db');
const moment = require('moment-timezone');
const { jidNormalizedUser } = require('@whiskeysockets/baileys');
const { unwrapMessage, pickText } = require('../utils/format');
const { parseForm, formatAmount } = require('./reminderForm');
const { resolveCustomerJid } = require('./reminderIdentity');

async function activateReminder(ctx, { saveCustomerContact = false } = {}) {
  try {
    const message = unwrapMessage(ctx.msg.message);
    const quoted = message.extendedTextMessage?.contextInfo;

    if (!quoted?.quotedMessage || !quoted?.stanzaId || !quoted?.participant) {
      return ctx.reply('Silakan reply form pelanggan yang sudah diisi dengan .reminder');
    }

    const sender = jidNormalizedUser(quoted.participant);
    const chat = jidNormalizedUser(ctx.from);

    const formText = pickText({ message: quoted.quotedMessage });
    const data = parseForm(formText);

    // Verifikasi nomor berdasarkan chat pelanggan.
    const customerJid = await resolveCustomerJid(
      ctx.sock,
      chat,
      data.number
    );

    // Form boleh dikirim oleh pelanggan atau akun bot sendiri.
    const ownJids = [
      ctx.sock.user?.id,
      ctx.sock.user?.lid
    ].filter(Boolean).map(jidNormalizedUser);

    if (!ownJids.includes(sender)) {
      if (data.number) {
        await resolveCustomerJid(ctx.sock, sender, data.number);
      } else if (sender !== chat) {
        throw new Error('Form tanpa nomor harus berasal dari chat pelanggan ini.');
      }
    }

    const sourceId = (data.number || customerJid) + ':' + quoted.stanzaId;

    const existing = db.prepare(`
      SELECT id FROM payment_reminders
      WHERE source_message_id = ?
OR (customer_jid = ? AND substr(source_message_id, -length(?)) = ?)
    `).get(sourceId, customerJid, ':' + quoted.stanzaId, ':' + quoted.stanzaId);

    if (existing) {
      return ctx.reply(`Form ini sudah terdaftar sebagai reminder #${existing.id}.`);
    }

    const now = Date.now();

    const result = db.prepare(`
      INSERT INTO payment_reminders (
        customer_jid, customer_name, product,
        amount, currency, duration, source_message_id,
        due_at, remind_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      customerJid,
      data.name,
      data.product,
      data.amount,
      data.currency,
      data.duration,
      sourceId,
      data.dueAt,
      data.remindAt,
      now,
      now
    );

    if (saveCustomerContact && ctx.msg?.key?.fromMe === true) {
      try {
        const { saveContact } = require('./contactService');

        await saveContact(ctx.sock, customerJid, data.name);
        console.log('[REMINDER CONTACT] Contact saved');
      } catch (err) {
        console.warn('[REMINDER CONTACT ERROR]', err.message);
      }
    }

    return ctx.reply(
      `✅ *REMINDER BERHASIL DIAKTIFKAN*\n\n` +
      `ID: #${result.lastInsertRowid}\n` +
      `Pelanggan: ${data.name}\n` +
      `WhatsApp: ${data.number ? "+" + data.number : data.username || "Identitas chat pribadi"}\n` +
      `Produk: ${data.product}\n` +
      `Durasi: ${data.duration}\n` +
      `Tagihan: ${formatAmount(data.amount, data.currency)}\n` +
      `Jatuh tempo: ${moment(data.dueAt).tz('Asia/Jakarta').format('DD-MM-YYYY')}\n` +
      `Pengingat: ${moment(data.remindAt).tz('Asia/Jakarta').format('DD-MM-YYYY HH:mm')} WIB\n\n` +
      `Status: Aktif`
    );

  } catch (err) {
    console.error('[REMINDER ACTIVATION ERROR]', err.message);
    return ctx.reply('Reminder gagal diaktifkan. Periksa kelengkapan form, nomor pengirim, dan tanggal jatuh tempo.');
  }
}

module.exports = { activateReminder };
