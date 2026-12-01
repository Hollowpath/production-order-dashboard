import { createApp } from './app.js';
import { config } from './config.js';
import { openDatabase } from './db/database.js';

const db = openDatabase(config.databasePath);
createApp(db).listen(config.port, config.host, () => {
  console.log(`API listening on http://${config.host}:${config.port}`);
});
