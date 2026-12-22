import { Report } from "../models/index.js";
import { deleteRow, findOldestRows } from "./rows.js";

// text: clean text from parseText in validation.js. facts: from parseReportFacts there.
export async function createReport(text, facts) {
  return Report.create({ text, ...facts });
}

export async function findOldestReports() {
  return findOldestRows(Report);
}

export function toReportJson(report) {
  const { id, text, page, dilemmaId, windowSize, browser, theme, createdAt } = report;
  return { id, text, page, dilemmaId, windowSize, browser, theme, createdAt };
}

// Return false if the report does not exist.
export async function deleteReport(reportId) {
  return deleteRow(Report, reportId);
}
