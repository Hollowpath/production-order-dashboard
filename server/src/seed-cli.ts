import { config } from './config.js';
import { openDatabase } from './db/database.js';
import { seedIfEmpty } from './seed.js';
import { seedSalesIfEmpty } from './sales/sales.seed.js';

const db = openDatabase(config.databasePath);
const inserted = seedIfEmpty(db);
console.log(inserted > 0 ? `Seeded ${inserted} orders.` : 'Orders already exist; nothing seeded.');
const salesInserted = seedSalesIfEmpty(db);
console.log(
  salesInserted > 0
    ? `Seeded ${salesInserted} sales orders and the item catalog.`
    : 'Sales data already exists; nothing seeded.',
);
db.close();
