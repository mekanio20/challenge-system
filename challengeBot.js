const { Telegraf } = require("telegraf");
const ExcelJS = require("exceljs");
const fs = require("fs");
const path = require("path");

const db = require("./db");

const bot = new Telegraf(process.env.CHALLENGE_BOT_TOKEN);

const accessSessions = {};
const reportSessions = {};
const exportSessions = {};

bot.start((ctx) => {
  accessSessions[ctx.from.id] = true;

  ctx.reply(
    `Salam!

Challenge botuna hoş geldiň.

Size berlen access koduny ýazyň.

Mysal: CH-8F3K2L`,
  );
});

function sendHelp(ctx) {
  return ctx.reply(
    `Bu bot arkaly siz:

- Access kodyňyzy tassyklap bilersiňiz (/start)
- Gündelik hasabat berip bilersiňiz (/report)

Ilki access koduňyz ýok bolsa, esasy bota ýüz tutuň.`
  );
}

bot.help(sendHelp);

// Günlük rapor başlat
bot.command("report", (ctx) => {
  const telegramId = ctx.from.id;

  let user;
  try {
    user = db
      .prepare(
        `SELECT * FROM users
         WHERE telegram_id = ?
           AND is_active = 1`,
      )
      .get(telegramId);
  } catch (err) {
    console.error(err);
    return ctx.reply("Ýalňyşlyk ýüze çykdy.");
  }

  if (!user) {
    return ctx.reply("Ilki access koduny giriziň.\n\n/start");
  }

  const today = new Date().toISOString().slice(0, 10);

  let existing;
  try {
    existing = db
      .prepare(
        `SELECT id
         FROM reports
         WHERE user_id = ?
           AND report_date = ?`,
      )
      .get(user.id, today);
  } catch (err) {
    console.error(err);
    return ctx.reply("Ýalňyşlyk ýüze çykdy.");
  }

  if (existing) {
    return ctx.reply(
      "Siz bu gün eýýäm hasabat doldurdyňyz. Her gün diňe 1 gezek hasabat tabşyryp bolýar.",
    );
  }

  reportSessions[telegramId] = {
    userId: user.id,
    step: 1,
    data: {},
  };

  ctx.reply("Bugün gündelik ýazdyňyzmy? (HAWA / ÝOK)");
});

// Excel export
bot.command("export", (ctx) => {
  exportSessions[ctx.from.id] = true;
  ctx.reply("Excel hasabatyny almak üçin paroly ýazyň:");
});

bot.on("text", async (ctx) => {
  const telegramId = ctx.from.id;
  const text = ctx.message.text.trim();

  if (text.startsWith("/")) return;

  // ======================
  // ACCESS CODE
  // ======================
  if (accessSessions[telegramId]) {
    let row;
    try {
      row = db
        .prepare(
          `SELECT * FROM users
           WHERE access_code = ?
             AND access_granted = 1
             AND access_used = 0`,
        )
        .get(text.toUpperCase());
    } catch (err) {
      console.error(err);
      return ctx.reply("Ýalňyşlyk ýüze çykdy.");
    }

    if (!row) {
      return ctx.reply("Ýalňyş ýa-da ulanylan access kody.");
    }

    try {
      db.prepare(
        `UPDATE users
         SET access_used = 1,
             is_active = 1,
             telegram_id = ?,
             first_name = ?,
             username = ?
         WHERE id = ?`,
      ).run(
        telegramId,
        ctx.from.first_name || "",
        ctx.from.username || "",
        row.id,
      );
    } catch (err) {
      console.error(err);
      return ctx.reply("Access tassyklanyp bilinmedi.");
    }

    delete accessSessions[telegramId];

    ctx.reply(
      `Access tassyklandy!

Indi siz challenge gatnaşyjysy.

Hasabat başlatmak üçin:
/report`,
    );

    return;
  }

  // ======================
  // EXPORT
  // ======================
  if (exportSessions[telegramId]) {
    if (text !== process.env.EXPORT_PASSWORD) {
      delete exportSessions[telegramId];
      return ctx.reply("Ýalňyş parol.");
    }

    delete exportSessions[telegramId];

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Challenge Reports");

    sheet.columns = [
      { header: "Access kody", key: "code", width: 15 },
      { header: "Ady we familiýasy", key: "name", width: 25 },
      { header: "Sene", key: "date", width: 15 },
      { header: "Gündelik ýazdym", key: "journal", width: 18 },
      { header: "Oýanan wagtym", key: "wake", width: 15 },
      { header: "Näçe sahypa okadym", key: "pages", width: 18 },
      { header: "Näçe sagat telefon ulandym", key: "phone", width: 22 },
      { header: "Näçe ädim ýöredim", key: "steps", width: 18 },
      { header: "Ertir üçin hökman etmeli 3 işim", key: "tasks", width: 45 },
    ];

    let rows;
    try {
      rows = db
        .prepare(
          `SELECT
             u.access_code,
             u.first_name,
             u.username,
             r.report_date,
             r.journal,
             r.wake_time,
             r.pages,
             r.phone_hours,
             r.steps,
             r.tomorrow_tasks
           FROM reports r
           JOIN users u ON r.user_id = u.id
           ORDER BY r.report_date DESC`,
        )
        .all();
    } catch (err) {
      console.error(err);
      return ctx.reply("Excel döredilip bilinmedi.");
    }

    rows.forEach((row) => {
      sheet.addRow({
        code: row.access_code,
        name: row.first_name || row.username || row.access_code,
        date: row.report_date,
        journal: row.journal,
        wake: row.wake_time,
        pages: row.pages,
        phone: row.phone_hours,
        steps: row.steps,
        tasks: row.tomorrow_tasks,
      });
    });

    const filePath = path.join(
      __dirname,
      `challenge_reports_${Date.now()}.xlsx`,
    );

    await workbook.xlsx.writeFile(filePath);

    await ctx.replyWithDocument({
      source: filePath,
      filename: "challenge_reports.xlsx",
    });

    fs.unlinkSync(filePath);

    return;
  }

  // ======================
  // REPORT
  // ======================
  if (!reportSessions[telegramId]) return sendHelp(ctx);

  const session = reportSessions[telegramId];

  switch (session.step) {
    case 1:
      session.data.journal = text;
      session.step = 2;
      return ctx.reply("Näçede oýandyňyz? (HH:MM)");

    case 2:
      session.data.wake_time = text;
      session.step = 3;
      return ctx.reply("Näçe sahypa okadyňyz?");

    case 3:
      session.data.pages = Number(text);
      session.step = 4;
      return ctx.reply("Näçe sagat telefon ulandyňyz?");

    case 4:
      session.data.phone_hours = Number(text);
      session.step = 5;
      return ctx.reply("Näçe ädim ýörediňiz?");

    case 5:
      session.data.steps = Number(text);
      session.step = 6;
      return ctx.reply("Ertir üçin hökman etmeli 3 işiňiz näme?");

    case 6:
      session.data.tomorrow_tasks = text;

      try {
        db.prepare(
          `INSERT INTO reports
            (user_id, report_date, journal,
             wake_time, pages,
             phone_hours, steps,
             tomorrow_tasks)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          session.userId,
          new Date().toISOString().slice(0, 10),
          session.data.journal,
          session.data.wake_time,
          session.data.pages,
          session.data.phone_hours,
          session.data.steps,
          session.data.tomorrow_tasks,
        );
      } catch (err) {
        console.error(err);
        return ctx.reply("Hasabat ýatda saklanyp bilinmedi.");
      }

      delete reportSessions[telegramId];

      ctx.reply("Hasabatyňyz kabul edildi. Sag boluň!");

      return;
  }
});

module.exports = bot;
