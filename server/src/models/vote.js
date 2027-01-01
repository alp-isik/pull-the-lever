import { DataTypes } from "sequelize";
import sequelize from "../db/connection.js";

const Vote = sequelize.define(
  "Vote",
  {
    playerId: { type: DataTypes.STRING(36), allowNull: false },
    dilemmaId: { type: DataTypes.INTEGER, allowNull: false },
    optionId: { type: DataTypes.INTEGER, allowNull: false },
  },
  {
    updatedAt: false,
    indexes: [
      // A player can vote only once on each dilemma.
      { unique: true, fields: ["playerId", "dilemmaId"] },
      // Counts the votes of one dilemma without a look at all the others.
      { fields: ["dilemmaId", "optionId"] },
    ],
  },
);

export default Vote;
