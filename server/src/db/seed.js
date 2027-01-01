// Add the starter dilemmas that the database does not have yet. The server does the same at each start, so this is
// only for a database that no server used, such as before npm run seed:votes. Run: npm run seed
import { sequelize } from "../models/index.js";
import { addNewStarterDilemmas } from "../services/dilemmas.js";

await sequelize.sync();
console.log(`Added ${await addNewStarterDilemmas()} starter dilemmas.`);
await sequelize.close();
