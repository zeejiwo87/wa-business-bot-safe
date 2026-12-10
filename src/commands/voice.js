const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { unwrapMessage, pickText } = require('../utils/format');
const { callGemini } = require('../modules/aiText');
const {
  textToVoice,
  convertAudio,
  geminiRequest
} = require('../modules/voiceService');

let busy = false;
let lastRequest = 0;

const MAX_AUDIO = 8 * 1024 * 1024;

async function readVoice(ctx) {
  const message = unwrapMessage(ctx.msg.message);
  const quoted = message.extendedTextMessage?.contextInfo;

  if (!quoted?.quotedMessage || !quoted?.stanzaId) {
    throw new Error('Silakan reply voice note dengan .voice');
  }

  const content = quoted.quotedMessage;
  const audio = content.audioMessage;

  if (!audio || audio.viewOnce) {
    throw new Error('Pesan yang direply harus berupa audio biasa.');
  }

  if (Number(audio.seconds || 0) > 120 ||
      Number(audio.fileLength || 0) > MAX_AUDIO) {
    throw new Error('Voice note maksimal 120 detik dan 8 MB.');
  }

  if (quoted.remoteJid && quoted.remoteJid !== ctx.from) {
    throw new Error('Audio harus berasal dari chat ini.');
  }

  const stream = await downloadMediaMessage({
    key: {
      remoteJid: ctx.from,
      id: quoted.stanzaId,
      fromMe: false
    },
    message: content
  }, 'stream', {
    options: { timeout: 15000 }
  });

  const chunks = [];
  let size = 0;

  const timer = setTimeout(() => {
    stream.destroy(new Error('Download audio timeout.'));
  }, 20000);

  try {
    for await (const chunk of stream) {
      size += chunk.length;

      if (size > MAX_AUDIO) {
        throw new Error('Ukuran audio melebihi batas.');
      }

      chunks.push(chunk);
    }
  } finally {
    clearTimeout(timer);
    stream.destroy();
  }

  const wav = await convertAudio(
    Buffer.concat(chunks),
    ['-f', 'ogg'],
    ['-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', '-f', 'wav']
  );

  const result = await geminiRequest(
    process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    {
      contents: [{
        parts: [
          {
            text: 'Kamu adalah asisten pribadi Catalog.id. Pahami bahasa Indonesia, Jawa ngoko, krama, dialek Malangan, bahasa walikan Malang, Sunda, Melayu Malaysia, Inggris, bahasa daerah lain dan bahasa campuran. Jawab dengan bahasa dan dialek yang sesuai dengan pengguna. Gunakan gaya percakapan natural seperti teman. Langsung berikan jawaban tanpa pembuka, tanpa memperkenalkan diri, tanpa markdown, tanpa instruksi pembacaan dan tanpa mengulang pertanyaan. Maksimal 100 kata. Jika tidak memahami ucapan pengguna, mintalah pengulangan tanpa mengarang.'
          },
          {
            inlineData: {
              mimeType: 'audio/wav',
              data: wav.toString('base64')
            }
          }
        ]
      }],
      generationConfig: {
        maxOutputTokens: 400
      }
    }
  );

  const answer = result.candidates?.[0]?.content?.parts
    ?.filter(p => !p.thought && p.text)
    .map(p => p.text)
    .join(' ')
    .trim();

  if (!answer) {
    throw new Error('AI tidak dapat memahami audio.');
  }

  return answer;
}

async function handleVoice(ctx, mode) {
  if (ctx.msg?.key?.fromMe !== true) return;
  if (!/@(lid|s\.whatsapp\.net)$/.test(ctx.from || '')) return;

  let input = String(ctx.argsText || '').trim();

  // TTS dari pesan yang direply
  if (mode === 'tts' && !input) {
    const message = unwrapMessage(ctx.msg.message);
    const quoted = message.extendedTextMessage?.contextInfo;

    if (quoted?.remoteJid && quoted.remoteJid !== ctx.from) {
      return ctx.reply('Pesan harus berasal dari chat ini.');
    }

    if (quoted?.quotedMessage) {
      const content = quoted.quotedMessage;

      if (
        content.viewOnceMessage ||
        content.viewOnceMessageV2 ||
        content.viewOnceMessageV2Extension ||
        content.imageMessage?.viewOnce ||
        content.videoMessage?.viewOnce ||
        content.audioMessage?.viewOnce
      ) {
        return ctx.reply('Pesan sekali lihat tidak didukung.');
      }

      input = pickText({ message: content });
    }

    if (!input) {
      return ctx.reply(
        'Gunakan .tts <teks> atau reply pesan teks dengan .tts'
      );
    }
  }

  if (mode === 'tts' && !input) {
    return ctx.reply('Gunakan: .tts <teks>');
  }

  if (input.length > 1200) {
    return ctx.reply('Maksimal 1200 karakter.');
  }

  if (busy || Date.now() - lastRequest < 5000) {
    return ctx.reply('Tunggu proses voice sebelumnya selesai.');
  }

  busy = true;
  lastRequest = Date.now();

  let answer = '';

  try {
    if (mode === 'tts') {
      answer = input;
    } else if (input) {
      answer = await callGemini(
        'Kamu adalah asisten pribadi Catalog.id. Pahami bahasa Indonesia, Jawa ngoko, krama, dialek Malangan, bahasa walikan Malang, Sunda, Melayu Malaysia, Inggris, bahasa daerah lain dan bahasa campuran. Jawab dengan bahasa dan dialek yang sesuai dengan pengguna. Gunakan gaya percakapan natural seperti teman. Langsung berikan jawaban tanpa pembuka, tanpa memperkenalkan diri, tanpa markdown, tanpa instruksi pembacaan dan tanpa mengulang pertanyaan. Maksimal 100 kata. Jika tidak memahami ucapan pengguna, mintalah pengulangan tanpa mengarang.',
        input,
        400
      );
    } else {
      const message = unwrapMessage(ctx.msg.message);
      const quoted = message.extendedTextMessage?.contextInfo;
      const content = quoted?.quotedMessage;

      if (quoted?.remoteJid && quoted.remoteJid !== ctx.from) {
        return ctx.reply('Pesan harus berasal dari chat ini.');
      }

      if (!content) {
        return ctx.reply('Reply pesan teks atau voice note dengan .voice');
      }

      if (
        content.viewOnceMessage ||
        content.viewOnceMessageV2 ||
        content.viewOnceMessageV2Extension ||
        content.imageMessage?.viewOnce ||
        content.videoMessage?.viewOnce ||
        content.audioMessage?.viewOnce
      ) {
        return ctx.reply('Pesan sekali lihat tidak didukung.');
      }

      const quotedText = String(
        content.conversation ||
        content.extendedTextMessage?.text ||
        ''
      ).trim();

      if (quotedText) {
        if (quotedText.length > 4000) {
          return ctx.reply('Pesan maksimal 4000 karakter.');
        }

        answer = await callGemini(
          'Kamu adalah asisten pribadi Catalog.id. Tanggapi isi pesan secara langsung dan natural seperti teman. Sesuaikan bahasa pengguna, termasuk Jawa Malangan, ngoko, krama, walikan, Indonesia, Melayu Malaysia, Inggris dan bahasa campuran. Tanpa pembuka, tanpa markdown, tanpa mengulang pesan. Maksimal 100 kata.',
          quotedText,
          400
        );
      } else {
        answer = await readVoice(ctx);
      }
    }

    answer = answer.slice(0, 1200);

    const audio = await textToVoice(answer);

    await ctx.sock.sendMessage(ctx.from, {
      audio,
      mimetype: 'audio/ogg; codecs=opus',
      ptt: true
    }, {
      quoted: ctx.msg
    });

    console.log('[VOICE] Voice note sent');

  } catch (err) {
    console.warn('[VOICE ERROR]', err.name);

    return ctx.reply(answer
      ? 'Voice note gagal dibuat. Berikut jawaban teks:\n\n' + answer
      : 'Voice gagal diproses. Gunakan .voice pertanyaan atau reply voice note OGG maksimal 120 detik.'
    );
  } finally {
    busy = false;
  }
}

async function tts(ctx) {
  return handleVoice(ctx, 'tts');
}

async function voice(ctx) {
  return handleVoice(ctx, 'voice');
}

module.exports = { tts, voice };
