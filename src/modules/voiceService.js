const { spawn } = require('node:child_process');

const MAX_AUDIO = 8 * 1024 * 1024;

async function geminiRequest(model, body) {
  const key = process.env.GEMINI_API_KEY;

  if (!key) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi.');
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-goog-api-key': key
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000)
    }
  );

  if (!response.ok) {
    throw new Error(`Gemini HTTP ${response.status}`);
  }

  return response.json();
}

function convertAudio(input, inputArgs, outputArgs) {
  return new Promise((resolve, reject) => {
    if (!Buffer.isBuffer(input) || !input.length || input.length > MAX_AUDIO) {
      return reject(new Error('Ukuran audio tidak valid.'));
    }

    const child = spawn('ffmpeg', [
      '-hide_banner',
      '-loglevel', 'error',
      '-threads', '1',
      ...inputArgs,
      '-i', 'pipe:0',
      '-vn',
      '-t', '120',
      ...outputArgs,
      'pipe:1'
    ], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe']
    });

    const chunks = [];
    let size = 0;

    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error('Konversi audio timeout.'));
    }, 20000);

    child.stdout.on('data', chunk => {
      size += chunk.length;

      if (size > MAX_AUDIO) {
        child.kill();
        reject(new Error('Output audio terlalu besar.'));
        return;
      }

      chunks.push(chunk);
    });

    child.stderr.resume();
    child.stdin.on('error', reject);

    child.on('error', err => {
      clearTimeout(timeout);
      reject(err);
    });

    child.on('close', code => {
      clearTimeout(timeout);

      if (code !== 0 || !size) {
        return reject(new Error('Konversi FFmpeg gagal.'));
      }

      resolve(Buffer.concat(chunks));
    });

    child.stdin.end(input);
  });
}

async function textToVoice(value) {
  const text = String(value || '').trim();

  if (!text || text.length > 1200) {
    throw new Error('Teks harus berisi 1-1200 karakter.');
  }

  const model = process.env.GEMINI_TTS_MODEL ||
    'gemini-3.8-flash-lite-tts';

  const data = await geminiRequest(model, {
    contents: [{
      parts: [{
        text: 'Bacakan teks berikut dengan jelas dan natural, tanpa tambahan komentar:\n' + text
      }]
    }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: 'Charon'
          }
        }
      }
    }
  });

  const audio = data.candidates?.[0]?.content?.parts
    ?.find(part => part.inlineData?.data)?.inlineData;

  if (!audio?.data) {
    throw new Error('Gemini tidak menghasilkan audio.');
  }

  if (audio.data.length > Math.ceil(MAX_AUDIO / 3) * 4) {
    throw new Error('Audio Gemini terlalu besar.');
  }

  const buffer = Buffer.from(audio.data, 'base64');
  const mime = String(audio.mimeType || '').toLowerCase();

  let inputArgs;

  if (buffer.subarray(0, 4).toString() === 'RIFF') {
    inputArgs = ['-f', 'wav'];
  } else if (
    mime.includes('audio/l16') ||
    mime.includes('audio/pcm')
  ) {
    const rate = Number(mime.match(/rate=(\d+)/)?.[1] || 24000);
    inputArgs = ['-f', 's16le', '-ar', String(rate), '-ac', '1'];
  } else {
    throw new Error('Format audio Gemini tidak didukung.');
  }

  return convertAudio(buffer, inputArgs, [
    '-ac', '1',
    '-ar', '48000',
    '-c:a', 'libopus',
    '-b:a', '32k',
    '-f', 'ogg'
  ]);
}

module.exports = {
  textToVoice,
  convertAudio,
  geminiRequest
};
