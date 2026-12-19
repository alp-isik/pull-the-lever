import { Report } from "../models/index.js";

// text: clean text from parseText in validation.js. facts: from parseReportFacts there.
export async function createReport(text, facts) {
  return Report.create({ text, ...facts });
}

// Oldest first, so the admin reads them in the order they came in.
export async function findAllReports() {
  return Report.findAll({ order: [["id", "ASC"]] });
}

export function toReportJson(report) {
  const { id, text, page, dilemmaId, windowSize, browser, theme, createdAt } = report;
  return { id, text, page, dilemmaId, windowSize, browser, theme, createdAt };
}

// Return false if the report does not exist.
export async function deleteReport(reportId) {
  const deletedCount = await Report.destroy({ where: { id: reportId } });
  if (deletedCount === 0) {
    return false;
  }
  return true;
}
