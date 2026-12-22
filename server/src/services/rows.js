// What the services of the admin page share.

// How many suggestions or reports the admin page gets at once.
const MAX_LISTED = 500;

// Oldest first, so the admin reads them in the order they came in. At most MAX_LISTED: after a delete
// and a reload, the next ones show.
export async function findOldestRows(model) {
  return model.findAll({ order: [["id", "ASC"]], limit: MAX_LISTED });
}

// Return false if the row does not exist.
export async function deleteRow(model, id) {
  const deletedCount = await model.destroy({ where: { id } });
  if (deletedCount === 0) {
    return false;
  }
  return true;
}
