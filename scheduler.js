const cron = require('node-cron');
const db = require('./db');

module.exports = (challengeBot) => {

  // Her gün 22:00
  cron.schedule('0 22 * * *', () => {

    db.all(
      `SELECT telegram_id
         FROM users
        WHERE is_active = 1`,
      async (err, rows) => {

        if (err) return;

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

      }
    );

  });

};