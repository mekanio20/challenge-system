require('dotenv').config();

const accessBot = require('./accessBot');
const challengeBot = require('./challengeBot');
const startScheduler = require('./scheduler');

accessBot.launch();
challengeBot.launch();
startScheduler(challengeBot);

console.log('Access Bot started');
console.log('Challenge Bot started');
console.log('Scheduler started');

process.once('SIGINT', () => {
  accessBot.stop('SIGINT');
  challengeBot.stop('SIGINT');
});

process.once('SIGTERM', () => {
  accessBot.stop('SIGTERM');
  challengeBot.stop('SIGTERM');
});