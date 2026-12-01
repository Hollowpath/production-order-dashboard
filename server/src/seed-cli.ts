import { config } from './config.js';
import { openDatabase } from './db/database.js';
import { seedIfEmpty } from './seed.js';

const db = openDatabase(config.databasePath);
const inserted = seedIfEmpty(db);
console.log(inserted > 0 ? `Seeded ${inserted} orders.` : 'Orders already exist; nothing seeded.');
db.close();
