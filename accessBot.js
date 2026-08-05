const { Telegraf, Markup } = require('telegraf');
const db = require('./db');

const bot = new Telegraf(process.env.ACCESS_BOT_TOKEN);

// Gerekli kanallar
const REQUIRED_CHANNELS = [
  '@bizlife_community',
  '@ksbtkm'
];

// Private kanalyň chat id-si (mysal: -1001234567890)
const PRIVATE_CHANNEL_ID = process.env.PRIVATE_CHANNEL_ID;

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

// Private kanal üçin bir gezeklik (single-use) invite link döreder
async function createOneTimeInviteLink(userId) {
  try {
    const link = await bot.telegram.createChatInviteLink(PRIVATE_CHANNEL_ID, {
      member_limit: 1,
      name: `access-${userId}-${Date.now()}`,
    });
    return link.invite_link;
  } catch (err) {
    console.error('Invite link döredilip bilinmedi:', err);
    return null;
  }
}

bot.start((ctx) => {
  ctx.reply(
    'Salam!\n\nIlki bilen şu kanallary yzarlaň:',
    Markup.inlineKeyboard([
      [Markup.button.url('Biz life', 'https://t.me/bizlife_community')],
      [Markup.button.url('KSB', 'https://t.me/ksbtkm')],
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

  let row;
  try {
    row = db.prepare(`SELECT * FROM users WHERE telegram_id = ?`).get(userId);
  } catch (err) {
    console.error(err);
    return ctx.reply('Ýalňyşlyk ýüze çykdy.');
  }

  // Her jogapda täze bir gezeklik link döredýäris (öňki link ulanylan bolsa işlemez)
  const inviteLink = await createOneTimeInviteLink(userId);
  const inviteLine = inviteLink
    ? `\n\nÝapyk kanala giriş linki (diňe 1 gezek işleýär):\n${inviteLink}`
    : '';

  // Daha önce kod aldıysa aynı kodu göster
  if (row && row.access_code) {
    return ctx.replyWithHTML(
      `Siziň access kodyňyz eýýäm döredilen.\n\nKod: <code>${row.access_code}</code>\n\nChallenge Bot:\n${process.env.CHALLENGE_BOT_LINK}${inviteLine}`
    );
  }

  const code = generateAccessCode();

  try {
    db.prepare(
      `INSERT INTO users
        (telegram_id, first_name, username,
         access_code, access_granted)
       VALUES (?, ?, ?, ?, 1)`
    ).run(userId, ctx.from.first_name || '', ctx.from.username || '', code);
  } catch (err) {
    console.error(err);
    return ctx.reply('Kod döredilip bilinmedi.');
  }

  await ctx.replyWithHTML(
    `Gutlaýas!\n\nIndi şu bota giriň:\n${process.env.CHALLENGE_BOT_LINK}${inviteLine}\n\nSiziň access kodyňyz:`
  );
  await ctx.replyWithHTML(
    `<code>${code}</code>`
  );
});

function sendHelp(ctx) {
  return ctx.reply(
    'Bu bot gatnaşyjylar üçin çäklendirilen kanala we challenge botuna giriş üçin access kod berýär.\n\n' +
    'Nädip ulanmaly:\n' +
    '1) Aşakdaky kanallary yzarlaň\n' +
    '2) "Yzarladym" düwmesine basyň\n' +
    '3) Size access kod we giriş linki iberiler\n\n' +
    'Başlamak üçin: /start'
  );
}

bot.help(sendHelp);

bot.on('text', (ctx) => {
  if (ctx.message.text.startsWith('/')) return;
  return sendHelp(ctx);
});

module.exports = bot;