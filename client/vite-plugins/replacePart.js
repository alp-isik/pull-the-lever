// Puts newText in the place of a part of index.html. part: a text or a pattern that must be in the page.
export function replacePart(page, part, newText) {
  const newPage = page.replace(part, () => newText);
  if (newPage === page) {
    throw new Error(`index.html has no ${part}.`);
  }
  return newPage;
}
