const moment = require('moment-timezone');

const TZ = 'Asia/Jakarta';

function normalizePhone(value) {
  const raw = String(value || '').trim();

  if (!/^\+?[\d\s()-]+$/.test(raw)) {
    throw new Error('Format nomor WhatsApp tidak valid.');
  }

  let number = raw.replace(/\D/g, '');

  if (number.startsWith('08') && !raw.startsWith('+')) {
    number = '62' + number.slice(1);
  } else if (number.startsWith('01') && !raw.startsWith('+')) {
    number = '60' + number.slice(1);
  } else if (number.startsWith('0')) {
    throw new Error('Gunakan kode negara, contoh +60 untuk Malaysia.');
  }

  if (!/^[1-9]\d{7,14}$/.test(number)) {
    throw new Error('Nomor WhatsApp tidak valid.');
  }

  return number;
}

function parseAmount(value, phone = '') {
  let raw = String(value || '').trim().toUpperCase();

  if (!/^(RP|RM)/.test(raw)) {
    const number = normalizePhone(phone);

    if (number.startsWith('62')) {
      raw = 'RP' + raw;
    } else if (number.startsWith('60')) {
      raw = 'RM' + raw;
    } else {
      throw new Error('Cantumkan mata uang Rp atau RM.');
    }
  }

  if (raw.startsWith('RM')) {
    raw = raw.replace(',', '.');
  }

  const idr = raw.match(/^RP\s*(\d+|\d{1,3}(?:\.\d{3})+)$/);
  const myr = raw.match(/^RM\s*(\d+)(?:\.(\d{1,2}))?$/);

  let amount;
  let currency;

  if (idr) {
    amount = Number(idr[1].replace(/\./g, ''));
    currency = 'IDR';
  } else if (myr) {
    amount = Number(myr[1]) * 100 +
      Number((myr[2] || '').padEnd(2, '0'));
    currency = 'MYR';
  } else {
    throw new Error('Nominal harus menggunakan Rp atau RM.');
  }

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('Nominal pembayaran tidak valid.');
  }

  return { amount, currency };
}

function formatAmount(amount, currency) {
  if (currency === 'MYR') {
    return 'RM' + (amount / 100).toFixed(2);
  }

  return 'Rp' + Number(amount).toLocaleString('id-ID');
}

function parseForm(text) {
  const fields = {};
  const keys = [
    'nama pelanggan',
    'nomor whatsapp',
    'produk',
    'durasi langganan',
    'nominal pembayaran',
    'tanggal order',
    'tanggal selesai order'
  ];

  for (const line of String(text || '').split(/\r?\n/)) {
    const match = line.replace(/\*/g, '').match(/^([^:]+):\s*(.*)$/);

    if (!match) continue;

    const key = match[1].trim().toLowerCase().replace('nominal pembayaran (rp/rm)', 'nominal pembayaran').replace('nomor whatsapp / username', 'nomor whatsapp');

    if (!keys.includes(key)) continue;
    if (Object.hasOwn(fields, key)) {
      throw new Error('Kolom form duplikat: ' + key);
    }

    fields[key] = match[2].trim();
  }

  for (const key of keys) {
    if (key !== 'nomor whatsapp' && !fields[key]) {
      throw new Error('Data belum lengkap: ' + key);
    }

    if ((fields[key] || '').length > 200) {
      throw new Error('Data terlalu panjang: ' + key);
    }
  }

  const due = moment.tz(
    fields['tanggal selesai order'],
    ['DD-MM-YYYY', 'YYYY-MM-DD'],
    true,
    TZ
  );

  if (!due.isValid() || due.valueOf() < moment.tz(TZ).startOf('day').valueOf()) {
    throw new Error('Tanggal jatuh tempo tidak valid atau sudah lewat.');
  }

  const order = moment.tz(
    fields['tanggal order'],
    ['DD-MM-YYYY', 'YYYY-MM-DD'],
    true,
    TZ
  );

  const durations = new Map([
    ['1 minggu', 6],
    ['1 bulan', 25]
  ]);

  const days = durations.get(
    fields['durasi langganan'].toLowerCase()
  );

  if (!order.isValid() || !days) {
    throw new Error('Tanggal order atau durasi tidak valid.');
  }

  if (order.isAfter(moment.tz(TZ).startOf('day'))) {
    throw new Error('Tanggal order tidak boleh berada di masa depan.');
  }

  const expectedEnd = order.clone().add(days, 'days');

  if (!due.isSame(expectedEnd, 'day')) {
    throw new Error('Tanggal selesai order tidak sesuai dengan durasi langganan.');
  }

  const remind = due.clone().subtract(1, 'day').hour(9);

  if (remind.valueOf() <= Date.now()) {
    throw new Error('Jadwal pengingat H-1 pukul 09.00 WIB sudah lewat.');
  }

  const identity = fields['nomor whatsapp'] || '';
  const username = /^@[a-zA-Z0-9_.]{1,64}$/.test(identity)
    ? identity
    : '';
  const number = identity && !username
    ? normalizePhone(identity)
    : '';

  return {
    name: fields['nama pelanggan'],
    username,
    number,
    product: fields['produk'],
    duration: fields['durasi langganan'],
    ...parseAmount(fields['nominal pembayaran'], number),
    dueAt: due.valueOf(),
    remindAt: remind.valueOf()
  };
}

module.exports = {
  normalizePhone,
  parseAmount,
  formatAmount,
  parseForm
};
