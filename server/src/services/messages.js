import { Message } from "../models/index.js";

// How many messages of one kind the admin page gets at once.
const MAX_LISTED = 500;

// kind: "suggestion" or "report". text: clean text from parseText in validation.js.
// facts: from parseReportFacts there, only for a report.
export async function createMessage(kind, text, facts) {
  return Message.create({ kind, text, facts });
}

// Oldest first, so the admin reads them in the order they came in. At most MAX_LISTED: after a delete
// and a reload, the next ones show.
export async function findOldestMessages(kind) {
  return Message.findAll({ where: { kind }, order: [["id", "ASC"]], limit: MAX_LISTED });
}

export function toMessageJson({ id, text, facts, createdAt }) {
  return { id, text, ...facts, createdAt };
}

// Return false if there is no message of this kind with this ID.
export async function deleteMessage(kind, id) {
  const deletedCount = await Message.destroy({ where: { kind, id } });
  return deletedCount > 0;
}
