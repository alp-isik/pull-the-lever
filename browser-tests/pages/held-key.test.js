// Enter that stays down presses one button, once, and sends a form once. The page moves the focus
// on to the next button at some moments, and that one waits for a press of its own. Space presses only when it comes up,
// so it needs nothing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { waitForPictures } from "../../scripts/start-game.js";
import { card, getFocusedText, openPage, page } from "./player.js";

// A keyboard sends the same key again and again, about 30 times a second.
const REPEAT_MS = 33;

const isSecondQuestion = () => page.getByText("Second question?").isVisible();

// Holds Enter until isDone() says so, and then half a second more.
async function holdEnter(isDone = () => true) {
  let repeatsLeft = 500 / REPEAT_MS;
  while (repeatsLeft > 0) {
    await page.keyboard.down("Enter");
    await page.waitForTimeout(REPEAT_MS);
    if (await isDone()) {
      repeatsLeft -= 1;
    }
  }
  await page.keyboard.up("Enter");
}

test("Enter held on an answer: the result stays until a new press", async () => {
  await openPage("/play");
  await waitForPictures(page);
  await card(/Pull it/).focus();
  const next = card(/Next dilemma/);
  let isResultSeen = false;
  await holdEnter(async () => {
    isResultSeen ||= (await next.isVisible()) || (await isSecondQuestion());
    return isResultSeen;
  });
  assert.equal(await isSecondQuestion(), false);
  assert.equal(await getFocusedText(), "Next dilemma");

  await page.keyboard.press("Enter");
  await page.getByText("Second question?").waitFor();
});

test("Enter held on a button that asks first: the question stays open", async () => {
  await openPage("/privacy");
  await card("Delete my answers").focus();
  const question = page.getByRole("group");
  await holdEnter();
  assert.equal(await question.isVisible(), true);
  assert.equal(await getFocusedText(), "Cancel");
});

test("Enter held in a field of one line: the form goes out once", async () => {
  await openPage("/admin");
  const logins = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/admin/login")) {
      logins.push(request);
    }
  });
  const field = page.getByLabel("Password", { exact: true });
  await field.fill("a wrong password");
  await holdEnter();
  await page.locator("main").getByText("Wrong password.").waitFor();
  assert.equal(logins.length, 1);

  await field.press("Enter");
  await page.waitForTimeout(300);
  assert.equal(logins.length, 2);
});

test("a held key still writes in a text field", async () => {
  await openPage("/suggest");
  const field = page.getByLabel("Your idea");
  await field.focus();
  await holdEnter();
  assert.match(await field.inputValue(), /^\n{10,}$/);
});
