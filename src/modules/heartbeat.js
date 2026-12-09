'use strict';

const fs = require('node:fs');
const path = require('node:path');

const directory = path.join(__dirname, '..', '..', 'storage', 'monitor');
const heartbeatFile = path.join(directory, 'heartbeat.json');

const startedAt = Date.now();

let state = {
  connection: 'starting',
  connectedAt: null,
  disconnectedAt: null,
  disconnectCode: null,
  loggedOut: false
};

function writeHeartbeat() {
  const tempFile = heartbeatFile + '.tmp-' + process.pid;

  try {
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });

    fs.writeFileSync(tempFile, JSON.stringify({
      bot: 'Catalog.id Bot',
      pid: process.pid,
      startedAt,
      heartbeatAt: Date.now(),
      ...state
    }, null, 2), { encoding: 'utf8', mode: 0o600 });

    fs.renameSync(tempFile, heartbeatFile);
  } catch (err) {
    console.error('[HEARTBEAT ERROR]', err.message);
  }
}

function updateHeartbeat(connection, code = null, loggedOut = false) {
  if (connection === 'open') {
    state.connection = 'online';
    state.connectedAt = Date.now();
    state.disconnectedAt = null;
    state.disconnectCode = null;
    state.loggedOut = false;
  } else if (connection === 'close') {
    state.connection = 'offline';
    state.disconnectedAt = state.disconnectedAt || Date.now();
    state.disconnectCode = code;
    state.loggedOut = loggedOut;
  }

  writeHeartbeat();
}

let timer = null;

function startHeartbeat() {
  if (timer) return;

  writeHeartbeat();

  timer = setInterval(writeHeartbeat, 15000);
  timer.unref();

  console.log('[HEARTBEAT] Monitoring active - every 15 seconds');
}

module.exports = {
  startHeartbeat,
  updateHeartbeat
};
