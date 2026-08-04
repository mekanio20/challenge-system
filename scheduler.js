const cron = require('node-cron');
const db = require('./db');

module.exports = (challengeBot) => {

  // Her gün 22:00
  cron.schedule('0 22 * * *', async () => {

    let rows;
    try {
      rows = db.prepare(`SELECT telegram_id FROM users WHERE is_active = 1`).all();
    } catch (err) {
      return;
    }

    for (const row of rows) {

      try {

        await challengeBot.telegram.sendMessage(
          row.telegram_id,
          `Günlük challenge wagty geldi.

Hasabaty doldurmak üçin:

/report`
        );

      } catch (e) {}

    }

  }, {
  timezone: "Asia/Ashgabat"
});

};
