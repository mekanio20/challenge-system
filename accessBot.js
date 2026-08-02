const { Telegraf, Markup } = require('telegraf');
const db = require('./db');

const bot = new Telegraf(process.env.ACCESS_BOT_TOKEN);

// Gerekli kanallar
const REQUIRED_CHANNELS = [
  '@bizlife_community',
];

function generateAccessCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  let code = 'CH-';

  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }

  return code;
}

async function isUserSubscribed(userId) {
  for (const channel of REQUIRED_CHANNELS) {
    try {
      const member = await bot.telegram.getChatMember(channel, userId);

      const ok =
        member.status === 'member' ||
        member.status === 'administrator' ||
        member.status === 'creator';

      if (!ok) return false;
    } catch (err) {
      console.error(err);
      return false;
    }
  }

  return true;
}

bot.start((ctx) => {
  ctx.reply(
    'Salam!\n\nIlki bilen şu kanallary yzarlaň:',
    Markup.inlineKeyboard([
      [Markup.button.url('Biz life', 'https://t.me/bizlife_community')],
      [Markup.button.callback('Yzarladym', 'CHECK_CHANNELS')],
    ])
  );
});

bot.action('CHECK_CHANNELS', async (ctx) => {
  const userId = ctx.from.id;

  const subscribed = await isUserSubscribed(userId);

  if (!subscribed) {
    return ctx.answerCbQuery('Ilki bilen ähli kanallary yzarlaň', {
      show_alert: true,
    });
  }

  db.get(
    `SELECT * FROM users WHERE telegram_id = ?`,
    [userId],
    (err, row) => {
      if (err) {
        console.error(err);
        return ctx.reply('Ýalňyşlyk ýüze çykdy.');
      }

      // Daha önce kod aldıysa aynı kodu göster
      if (row && row.access_code) {
        return ctx.reply(
          `Siziň access kodyňyz eýýäm döredilen.\n\nKod: ${row.access_code}\n\nChallenge Bot:\n${process.env.CHALLENGE_BOT_LINK}`
        );
      }

      const code = generateAccessCode();

      db.run(
        `INSERT INTO users
          (telegram_id, first_name, username,
           access_code, access_granted)
         VALUES (?, ?, ?, ?, 1)`,
        [
          userId,
          ctx.from.first_name || '',
          ctx.from.username || '',
          code,
        ],
        (err) => {
          if (err) {
            console.error(err);
            return ctx.reply('Kod döredilip bilinmedi.');
          }

          ctx.reply(
            `Gutlaýas!\n\nSiziň access kodyňyz: ${code}\ n\nIndi şu bota giriň:\n${process.env.CHALLENGE_BOT_LINK}`
          );
        }
      );
    }
  );
});

module.exports = bot;