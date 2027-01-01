import { DataTypes } from "sequelize";
import { MAX_MESSAGE_LENGTH } from "../../../shared/limits.js";
import sequelize from "../db/connection.js";

// What a player wrote to the admin: an idea for a dilemma, or a problem.
const Message = sequelize.define(
  "Message",
  {
    // "suggestion" or "report".
    kind: { type: DataTypes.STRING(20), allowNull: false },
    text: { type: DataTypes.STRING(MAX_MESSAGE_LENGTH), allowNull: false },
    // What a report says next to its text: see parseReportFacts in validation.js. null for a suggestion.
    // The dilemma in it is no link to the Dilemma table, so a report stays when the admin deletes its dilemma.
    facts: { type: DataTypes.JSON },
  },
  { updatedAt: false },
);

export default Message;
