async function testbutton(ctx) {
  console.log('[INTERACTIVE] Button handler started');
  const sent = await ctx.sock.sendMessage(ctx.from, {
    interactive: {
      body: 'Fauzy Store - Button Test',
      footer: 'Baileys 7.2.0',
      nativeFlow: {
        buttons: [
          { type: 'quick_reply', id: 'test_menu', text: 'Menu' },
          { type: 'quick_reply', id: 'test_ping', text: 'Ping' },
          { type: 'quick_reply', id: 'test_payment', text: 'Payment' }
        ]
      }
    }
  }, { quoted: ctx.msg });
  console.log('[INTERACTIVE SENT]', sent?.key?.id || 'NO MESSAGE ID');
}

async function testlist(ctx) {
  console.log('[INTERACTIVE] List handler started');
  const sent = await ctx.sock.sendMessage(ctx.from, {
    interactive: {
      body: 'Silakan pilih layanan.',
      footer: 'Fauzy Store',
      nativeFlow: {
        buttons: [
          {
            type: 'single_select',
            title: 'Pilih Layanan',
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
        ]
      }
    }
  }, { quoted: ctx.msg });
  console.log('[INTERACTIVE SENT]', sent?.key?.id || 'NO MESSAGE ID');
}

module.exports = { testbutton, testlist };
