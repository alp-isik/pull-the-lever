import { DataTypes } from "sequelize";
import { MAX_DILEMMA_LENGTH } from "../../../shared/limits.js";
import sequelize from "../db/connection.js";

// Every dilemma with its two options is in the game. One without options only keeps the key of a starter dilemma
// that the admin took out, so it does not come back (see deleteDilemma in services/dilemmas.js).
const Dilemma = sequelize.define("Dilemma", {
  text: { type: DataTypes.STRING(MAX_DILEMMA_LENGTH), allowNull: false },
  // The fixed name of a starter dilemma, such as "strangers-or-mom". The end screen finds the
  // player's answers by it. null for a dilemma from the admin form.
  key: { type: DataTypes.STRING(40), unique: true },
  // Who thought of the question first, for example "Based on the Moral Machine, 2018", or null.
  credit: { type: DataTypes.STRING(100) },
});

export default Dilemma;
