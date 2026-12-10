const config = require('../config');
const moment = require('moment-timezone');

async function sendForm(ctx, duration, days) {
  const orderDate = moment.tz('Asia/Jakarta').startOf('day');
  const endDate = orderDate.clone().add(days, 'days');

  return ctx.reply(
    `📝 *FORM ORDER CATALOG.ID*

Nama pelanggan:
Nomor WhatsApp / Username:
Produk:
Nominal pembayaran (Rp/RM):

Durasi langganan: ${duration}
Tanggal order: ${orderDate.format('DD-MM-YYYY')}
Tanggal selesai order: ${endDate.format('DD-MM-YYYY')}

🌐 ${config.website}`
  );
}

async function form7(ctx) {
  return sendForm(ctx, '1 minggu', 6);
}

async function form30(ctx) {
  return sendForm(ctx, '1 bulan', 25);
}

module.exports = { form7, form30 };
