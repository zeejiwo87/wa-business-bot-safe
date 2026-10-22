'use strict';

const https = require('https');
const path = require('path');

// Read .env from the project root. The main configuration may already load it.
try {
  require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
} catch (err) {
  // When dotenv is not installed, environment variables injected by PM2 still work.
  if (err.code !== 'MODULE_NOT_FOUND') {
    console.error('[TELEGRAM CONFIG ERROR]', err.message);
  }
}

const recentIds = new Map();
const DEDUP_MS = 10 * 60 * 1000;
const MAX_PREVIEW = 240;

function isPrivateIncoming(msg) {
  const jid = String(msg?.key?.remoteJid || '');
  return Boolean(
    msg?.message &&
    msg?.key?.id &&
    msg?.key?.fromMe === false &&
    (jid.endsWith('@s.whatsapp.net') || jid.endsWith('@lid'))
  );
}

function hasViewOnce(content) {
  if (!content || typeof content !== 'object') return false;
  if (content.viewOnceMessage || content.viewOnceMessageV2 || content.viewOnceMessageV2Extension) return true;
  if (content.imageMessage?.viewOnce || content.videoMessage?.viewOnce) return true;
  return hasViewOnce(content.ephemeralMessage?.message) ||
    hasViewOnce(content.documentWithCaptionMessage?.message) ||
    hasViewOnce(content.editedMessage?.message);
}

function getPreview(msg, pickText) {
  if (hasViewOnce(msg.message)) return '[Pesan sekali lihat — isi disembunyikan]';
  let value = '';
  try { value = String(pickText(msg) || '').trim(); } catch (_) { /* fallback */ }
  if (!value) {
    const content = msg.message?.ephemeralMessage?.message || msg.message || {};
    if (content.imageMessage) value = '[Foto]';
    else if (content.videoMessage) value = '[Video]';
    else if (content.audioMessage) value = '[Pesan suara/audio]';
    else if (content.documentMessage) value = '[Dokumen]';
    else if (content.stickerMessage) value = '[Stiker]';
    else value = '[Pesan nonteks]';
  }
  value = value.replace(/\s+/g, ' ');
  return value.length > MAX_PREVIEW ? value.slice(0, MAX_PREVIEW) + '…' : value;
}

function postTelegram(token, chatId, message) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({ chat_id: chatId, text: message, disable_web_page_preview: true });
    const req = https.request({
      hostname: 'api.telegram.org',
      port: 443,
      path: `/bot${token}/sendMessage`,
      method: 'POST',
      timeout: 8000,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
    }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { if (data.length < 8192) data += chunk; });
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          if (res.statusCode >= 200 && res.statusCode < 300 && result.ok) return resolve();
          return reject(new Error(`Telegram HTTP ${res.statusCode}: ${result.description || 'unknown error'}`));
        } catch (_) {
          return reject(new Error(`Telegram HTTP ${res.statusCode}: invalid response`));
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error('Telegram request timed out')));
    req.on('error', reject);
    req.end(payload);
  });
}

async function notifyPrivateMessage(msg, pickText) {
  if (!isPrivateIncoming(msg)) return;
  if (process.env.TELEGRAM_NOTIFICATIONS_ENABLED === 'false') return;

  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) return;

  const key = `${msg.key.remoteJid}:${msg.key.id}`;
  const now = Date.now();
  for (const [id, expiry] of recentIds) if (expiry < now) recentIds.delete(id);
  if (recentIds.has(key)) return;
  recentIds.set(key, now + DEDUP_MS);

  const sender = String(msg.pushName || '').trim() ||
    String(msg.key.remoteJid).split('@')[0];
  const time = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(new Date());

  const text = [
    '📩 PESAN WHATSAPP BARU',
    `👤 Pengirim: ${sender}`,
    `💬 Pesan: ${getPreview(msg, pickText)}`,
    `🕒 Waktu: ${time} WIB`,
  ].join('\n');

  try {
    await postTelegram(token, chatId, text);
    console.log('[TELEGRAM] Notifikasi terkirim');
  } catch (err) {
    // Allow retry on a duplicate event if sending failed.
    recentIds.delete(key);
    console.error('[TELEGRAM ERROR]', err.message);
  }
}

module.exports = { notifyPrivateMessage };
