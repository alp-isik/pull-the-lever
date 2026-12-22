import { DataTypes } from "sequelize";
import { MAX_REPORT_LENGTH } from "../../../shared/limits.js";
import sequelize from "../db/connection.js";
import { MAX_BROWSER_LENGTH } from "../validation.js";

// A problem that a player reported. Only the text is always there: the other fields are null when
// the player's browser did not send them, or sent something wrong.
const Report = sequelize.define(
  "Report",
  {
    text: { type: DataTypes.STRING(MAX_REPORT_LENGTH), allowNull: false },
    // Where the player came from: one of REPORT_PAGES.
    page: { type: DataTypes.STRING(20) },
    // The last dilemma the player saw. No link to the Dilemma table, so a report stays when the
    // admin deletes its dilemma.
    dilemmaId: { type: DataTypes.INTEGER },
    // The size of the browser window, for example "390 x 844".
    windowSize: { type: DataTypes.STRING(20) },
    // For example "Chrome 142 on Windows".
    browser: { type: DataTypes.STRING(MAX_BROWSER_LENGTH) },
    // One of THEMES.
    theme: { type: DataTypes.STRING(10) },
  },
  { updatedAt: false },
);

export default Report;
