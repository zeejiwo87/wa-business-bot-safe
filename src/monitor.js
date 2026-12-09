'use strict';

const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const os = require('node:os');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);

async function getPm2Status() {
  try {
    const { stdout } = await execFileAsync('pm2', ['jlist'], {
      timeout: 5000,
      maxBuffer: 10 * 1024 * 1024
    });

    const processes = JSON.parse(stdout);
    const bot = processes.find(p => p.name === 'wa-business-bot');

    if (!bot) return { status: 'not_found' };

    return {
      status: bot.pm2_env?.status || 'unknown',
      restarts: bot.pm2_env?.restart_time ?? 0
    };
  } catch (_) {
    return { status: 'unknown' };
  }
}

require('dotenv').config({
  path: path.join(__dirname, '..', '.env'),
  quiet: true
});

const heartbeatFile = path.join(
  __dirname, '..', 'storage', 'monitor', 'heartbeat.json'
);

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;

const CHECK_MS = 30000;
const STALE_MS = 90000;
const OFFLINE_MS = 60000;

let lastStatus = null;
let offlineSince = null;
let checking = false;

let lastProcess = null;
let lastPm2Restarts = null;
let restartHistory = [];
let lastRestartAlert = 0;

async function checkRestartLoop(heartbeat, now, pm2Status) {
  if (!heartbeat?.pid || !heartbeat?.startedAt) return;

  const identity = `${heartbeat.pid}:${heartbeat.startedAt}`;

  const counter = pm2Status?.restarts;

  if (Number.isSafeInteger(counter) && counter >= 0) {
    if (lastPm2Restarts !== null && counter > lastPm2Restarts) {
      const delta = Math.min(counter - lastPm2Restarts, 100);

      for (let i = 0; i < delta; i++) {
        restartHistory.push(now);
      }
    }

    lastPm2Restarts = counter;
  } else {
    if (lastProcess && lastProcess !== identity) {
      restartHistory.push(now);
    }

    lastPm2Restarts = null;
  }

  lastProcess = identity;

  restartHistory = restartHistory.filter(
    time => now - time <= 10 * 60 * 1000
  );

  if (
    restartHistory.length >= 3 &&
    now - lastRestartAlert >= 30 * 60 * 1000
  ) {
    await sendTelegram([
      '⚠️ CATALOG.ID BOT RESTART LOOP',
      '',
      `Restart terdeteksi: ${restartHistory.length} kali`,
      'Periode: 10 menit terakhir',
      `Server: ${os.hostname()}`,
      `Waktu: ${timeWib()}`,
      '',
      'Silakan periksa PM2 dan error log bot.',
      '🌐 https://catalogprem.web.id'
    ].join('\n'));

    lastRestartAlert = now;
  }
}

function sendTelegram(text) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true
    });

    const req = https.request({
      hostname: 'api.telegram.org',
      path: `/bot${token}/sendMessage`,
      method: 'POST',
      timeout: 8000,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, res => {
      let data = '';

      res.on('data', chunk => { data += chunk; });

      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          if (res.statusCode === 200 && result.ok) {
            resolve();
          } else {
            reject(new Error('Telegram HTTP ' + res.statusCode));
          }
        } catch (err) {
          reject(new Error('Invalid Telegram response'));
        }
      });

      res.on('error', reject);
    });

    req.on('timeout', () => {
      req.destroy(new Error('Telegram timeout'));
    });

    req.on('error', reject);
    req.end(payload);
  });
}

function timeWib() {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'medium'
  }).format(new Date()) + ' WIB';
}

async function check() {
  if (checking) return;
  checking = true;

  try {
    let heartbeat = null;

    try {
      heartbeat = JSON.parse(
        fs.readFileSync(heartbeatFile, 'utf8')
      );
    } catch (_) {}

    const now = Date.now();

    const pm2Status = await getPm2Status();
    await checkRestartLoop(heartbeat, now, pm2Status);

    const stale = !heartbeat ||
      !Number.isFinite(heartbeat.heartbeatAt) ||
      now - heartbeat.heartbeatAt > STALE_MS;

    const online = !stale &&
      heartbeat.connection === 'online' &&
      ['online', 'unknown'].includes(pm2Status.status);

    if (online) {
      if (lastStatus === 'offline') {
        const duration = Math.floor(
          (now - offlineSince) / 1000
        );

        await sendTelegram([
          '🟢 CATALOG.ID BOT KEMBALI ONLINE',
          '',
          'Koneksi WhatsApp: Terhubung',
          `Downtime: ${duration} detik`,
          `Server: ${os.hostname()}`,
          `Waktu: ${timeWib()}`,
          '',
          '🌐 https://catalogprem.web.id'
        ].join('\n'));
      }

      lastStatus = 'online';
      offlineSince = null;
      return;
    }

    offlineSince = offlineSince || now;

    if (
      now - offlineSince >= OFFLINE_MS &&
      lastStatus !== 'offline'
    ) {
      const reason = stale
        ? 'Heartbeat berhenti atau proses bot bermasalah'
        : heartbeat.loggedOut
          ? 'Session logout - perlu tautkan ulang'
          : 'Koneksi WhatsApp terputus';

      await sendTelegram([
        '🔴 CATALOG.ID BOT OFFLINE',
        '',
        `Penyebab: ${reason}`,
        `Disconnect code: ${heartbeat?.disconnectCode ?? '-'}`,
        `Status PM2: ${pm2Status.status}`,
        `Server: ${os.hostname()}`,
        `Waktu: ${timeWib()}`,
        '',
        '🌐 https://catalogprem.web.id'
      ].join('\n'));

      lastStatus = 'offline';
    }
  } catch (err) {
    console.error('[MONITOR ERROR]', err.message);
  } finally {
    checking = false;
  }
}

if (!token || !chatId) {
  console.error('[MONITOR] Konfigurasi Telegram belum tersedia');
  process.exit(1);
}

console.log('[MONITOR] Catalog.id Bot monitoring active');

setInterval(check, CHECK_MS);
check();
