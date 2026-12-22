// Fill an empty database with the starter dilemmas. Run: npm run seed
import { Dilemma, sequelize } from "../models/index.js";
import { createDilemma } from "../services/dilemmas.js";
// "with { type: 'json' }" tells Node to load the file as JSON data, not as code.
import starterDilemmas from "./dilemmas.json" with { type: "json" };

await sequelize.sync();

const existing = await Dilemma.findAll();
if (existing.length > 0) {
  console.log(`The database already has ${existing.length} dilemmas. Nothing was added.`);
  const missing = starterDilemmas.filter(({ key }) => !existing.some((item) => item.key === key));
  if (missing.length > 0) {
    console.log(`${missing.length} starter dilemmas are not in it. How to get them: docs/setup.md`);
  }
} else {
  // All or none: after a stop halfway, the next run starts again from an empty database.
  await sequelize.transaction(async (transaction) => {
    for (const { text, doNothing, pullTheLever, key, credit } of starterDilemmas) {
      await createDilemma(text, doNothing, pullTheLever, { key, credit, transaction });
    }
  });
  console.log(`Added ${starterDilemmas.length} dilemmas.`);
}

await sequelize.close();
