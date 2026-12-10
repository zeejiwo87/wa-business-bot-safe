const config = require('../config');



// ====================================================================
// 📋 MENU UTAMA
// ====================================================================

async function menu(ctx) {
  const prefix =
    config.prefix || '.';

  const botName =
    config.botName ||
    'Catalog.id Bot';

  const owner = ctx.msg?.key?.fromMe === true;


  // ==================================================================
  // 👤 MENU CUSTOMER
  // ==================================================================

  if (!owner) {
    const text = `✨ *${botName}* ✨
🌐 ${config.website}

Selamat datang di layanan *Catalog.id Bot*.

*INFORMASI*
• ${prefix}payment — metode pembayaran

*INFORMASI LAINNYA*
• ${prefix}gempa — informasi gempa terbaru
• ${prefix}cuaca — informasi cuaca
• ${prefix}ping — cek respon bot

Untuk informasi produk premium, harga, ketersediaan, atau pemesanan, silakan hubungi admin.

Terima kasih telah menghubungi *Catalog.id Bot*.`;

    await ctx.reply(
      text
    );

    return;
  }


  // ==================================================================
  // 👑 MENU OWNER
  // ==================================================================

  const text = `✨ *${botName}* ✨
🌐 ${config.website}
👑 *OWNER MENU*

*AI CUSTOMER SERVICE*
• ${prefix}aion — aktifkan AI customer service
• ${prefix}aioff — nonaktifkan AI customer service
• ${prefix}aistatus — cek status AI

Harga dan paket AI mengikuti:
src/data/pricelist.txt

*AI MANUAL*
• ${prefix}balas <teks> — buat balasan WhatsApp
• ${prefix}maaf <masalah> — buat pesan permintaan maaf
• ${prefix}romantis <tema> — buat pesan romantis

Command AI manual tetap dapat digunakan meskipun ${prefix}aioff.

*PEMBAYARAN*
• ${prefix}payment — tampilkan metode pembayaran

*PERSONAL JARVIS*
• ${prefix}jarvis <teks> — ngobrol dengan asisten pribadi
• ${prefix}jarvis — reply pesan untuk ditanggapi
• ${prefix}jarvis voice — reply pesan dengan jawaban VN
• ${prefix}jarvis voice <teks> — jawaban berupa suara
• ${prefix}jarvis search <pertanyaan> — pencarian internet
• ${prefix}jarvis reset — hapus riwayat percakapan

*AI VOICE ASSISTANT*
• ${prefix}tts <teks> — ubah teks menjadi voice note
• ${prefix}tts — reply pesan untuk dibacakan
• ${prefix}voice <pertanyaan> — jawaban AI berupa suara
• ${prefix}voice — reply teks atau voice note untuk dijawab AI

*AI WEB SEARCH*
• ${prefix}search <pertanyaan> — cari informasi internet dengan AI

*MANAJEMEN KONTAK*
• ${prefix}savekontak Nama — simpan atau perbarui kontak
• ${prefix}reminder save — aktifkan reminder sekaligus simpan kontak

*PAYMENT REMINDER*
• ${prefix}form7 — form order mingguan (6 hari)
• ${prefix}form30 — form order bulanan (25 hari)
• ${prefix}reminder — reply form pelanggan
• ${prefix}reminder list — daftar pengingat
• ${prefix}reminder info ID — detail pengingat
• ${prefix}lunas [ID] — tandai pembayaran lunas
• ${prefix}reminderdel [ID] — batalkan pengingat

*AUTO TYPING*
• ${prefix}autotyping on — aktifkan indikator mengetik
• ${prefix}autotyping off — nonaktifkan indikator mengetik
• ${prefix}autotyping status — cek status Auto Typing

*NO CALL & AUTO RESPONSE*
• ${prefix}nocall on — tolak panggilan dan balas otomatis
• ${prefix}nocall off — nonaktifkan fitur
• ${prefix}nocall status — cek status
• ${prefix}nocall setpesan <teks> — ubah pesan balasan
• ${prefix}nocall resetpesan — gunakan pesan bawaan

*FITUR GRUP*
• ${prefix}grup on — aktifkan bot di grup ini
• ${prefix}grup off — nonaktifkan bot di grup ini
• ${prefix}grup status — cek status bot di grup

Saat ${prefix}grup off, bot tidak akan merespons pesan maupun command lain di grup tersebut.

*CUSTOM TEXT*
• ${prefix}addtext — tambah custom text
• ${prefix}deltext — hapus custom text

*UTILITAS*
• ${prefix}googleimage — pencarian gambar
• ${prefix}gempa — informasi gempa terbaru
• ${prefix}cuaca — informasi cuaca
• ${prefix}ping — cek respon bot
• ${prefix}me — cek profil pengguna

*LOG & PENYIMPANAN*
• ${prefix}setlog on — aktifkan audit log
• ${prefix}setlog off — nonaktifkan audit log
• ${prefix}reset stats — cek penggunaan penyimpanan
• ${prefix}reset logs confirm — hapus audit log
• ${prefix}reset uploads confirm — hapus file upload
• ${prefix}reset deliveries confirm — hapus file delivery

*MENU & DAFTAR COMMAND*
• ${prefix}command
• ${prefix}commands — daftar command
• ${prefix}menu — tampilkan menu
• ${prefix}help — alias menu
• ${prefix}bayar — alias payment
• ${prefix}group — alias grup`;

  await ctx.reply(
    text
  );
}


// ====================================================================
// EXPORT
// ====================================================================

module.exports = menu;