async function testbutton(ctx) {
  console.log('[INTERACTIVE] Legacy Button started');

  const sent = await ctx.sock.sendMessage(ctx.from, {
    replyButtons: {
      body: 'Fauzy Store - Pilih Layanan',
      footer: 'Baileys 7.2.0',
      buttons: [
        { id: 'test_menu', text: 'Menu' },
        { id: 'test_ping', text: 'Ping' },
        { id: 'test_payment', text: 'Payment' }
      ]
    }
  });

  console.log('[INTERACTIVE SENT]', sent?.key?.id);
}

async function testlist(ctx) {
  console.log('[INTERACTIVE] Legacy List started');

  const sent = await ctx.sock.sendMessage(ctx.from, {
    list: {
      title: 'Fauzy Store',
      body: 'Silakan pilih layanan.',
      buttonText: 'Pilih Layanan',
      footer: 'Fauzy Store',
      sections: [
        {
          title: 'Menu Utama',
          rows: [
            { id: 'test_menu', title: 'Menu', description: 'Daftar command' },
            { id: 'test_ping', title: 'Ping', description: 'Cek performa bot' },
            { id: 'test_payment', title: 'Payment', description: 'Metode pembayaran' }
          ]
        }
      ]
    }
  });

  console.log('[INTERACTIVE SENT]', sent?.key?.id);
}

module.exports = { testbutton, testlist };
