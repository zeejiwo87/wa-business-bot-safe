const { isOwner } = require('../utils/format');
const { getSetting, setSetting } = require('../modules/orderService');

async function autotyping(ctx) {
  if (!isOwner(ctx.msg)) {
    return;
  }

  const mode = String(ctx.args?.[0] || '').toLowerCase();

  if (mode === 'on' || mode === 'off') {
    setSetting('auto_typing', mode);

    return ctx.reply(
      mode === 'on'
        ? '✅ Auto Typing diaktifkan.'
        : '❌ Auto Typing dinonaktifkan.'
    );
  }

  const enabled = getSetting('auto_typing', 'off') === 'on';

  return ctx.reply(
    `⌨️ *AUTO TYPING*

Status: ${enabled ? 'ON' : 'OFF'}

.autotyping on
.autotyping off
.autotyping status`
  );
}

module.exports = autotyping;
