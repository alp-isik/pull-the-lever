// The forms of the Suggest and the report page: a text that is kept, too long or on its way, and a button that never
// moves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { LAPTOP, PHONE, SMALL_PHONE } from "../helpers/screens.js";
import { holdRequests } from "../helpers/steps.js";
import { card, getSeenText, openPage, origin, page, waitForFocus } from "./player.js";

test("a form takes no typing while it sends", async () => {
  await openPage("/suggest");
  const letGo = await holdRequests(page, "**/api/suggestions");
  const field = page.getByLabel("Your idea");
  await field.fill("My cat");
  await card("Send it").click();
  await card("Sending…").waitFor();
  await field.focus();
  await page.keyboard.type(" and my dog");
  assert.equal(await field.inputValue(), "My cat");
  letGo();
  await getSeenText("Thanks! Your idea is on its way.").waitFor();
});

// The two pages with the same form: its path, the name of its field, where it sends the text, and its thanks.
const TEXT_FORMS = [
  ["/suggest", "Your idea", "**/api/suggestions", "Thanks! Your idea is on its way."],
  ["/report", "The problem", "**/api/reports", "Thanks! Your report is on its way."],
];

test("a text that was not sent is still there when the player comes back, until it is sent", async () => {
  for (const [path, label, , thanks] of TEXT_FORMS) {
    await openPage(path);
    const field = page.getByLabel(label);
    const leaveAndComeBack = async () => {
      await page.getByRole("link", { name: "Pull the Lever" }).click();
      await waitForFocus("Would you pull the lever?");
      await page.goBack();
      await field.waitFor();
    };
    await field.fill("My cat");
    await leaveAndComeBack();
    assert.equal(await field.inputValue(), "My cat", path);
    await page.reload();
    assert.equal(await field.inputValue(), "My cat", `${path} after a reload`);
    // The other form has a text of its own.
    const [otherPath, otherLabel] = TEXT_FORMS.find(([other]) => other !== path);
    await page.goto(`${origin}${otherPath}`);
    assert.equal(await page.getByLabel(otherLabel).inputValue(), "", otherPath);
    await page.goBack();

    await card("Send it").click();
    await getSeenText(thanks).waitFor();
    await leaveAndComeBack();
    assert.equal(await field.inputValue(), "", `${path} after it was sent`);
    await page.context().close();
  }
});

test("a paste that is too long stays whole, and the form says how much too long it is", async () => {
  await openPage("/suggest");
  let suggestions = 0;
  page.on("request", (request) => {
    suggestions += request.url().endsWith("/api/suggestions") ? 1 : 0;
  });
  const field = page.getByLabel("Your idea");
  await field.focus();
  await page.keyboard.insertText("x".repeat(345));
  assert.equal((await field.inputValue()).length, 345);
  await getSeenText("Too long by 45 characters.").waitFor();
  assert.equal(await field.getAttribute("aria-invalid"), "true");
  await page
    .locator("#status-announcer")
    .getByText("Too long by 45 characters.")
    .waitFor({ state: "attached" });

  await card("Send it").click();
  assert.equal(await field.evaluate((box) => box === document.activeElement), true);
  assert.equal(suggestions, 0);

  for (let press = 0; press < 44; press += 1) {
    await page.keyboard.press("Backspace");
  }
  await getSeenText("Too long by 1 character.").waitFor();
  await page.keyboard.press("Backspace");
  await getSeenText("Too long").waitFor({ state: "detached" });
  assert.equal(await field.getAttribute("aria-invalid"), "false");
  await card("Send it").click();
  await getSeenText("Thanks! Your idea is on its way.").waitFor();
  assert.equal(suggestions, 1);
});

test("the button of a form keeps its place and its width while it sends, and at every message", async () => {
  for (const [path, label, api, thanks] of TEXT_FORMS) {
    for (const [viewport, fontSize] of [
      [LAPTOP, 16],
      [LAPTOP, 32],
      [PHONE, 16],
      [PHONE, 32],
      [SMALL_PHONE, 16],
      [SMALL_PHONE, 32],
    ]) {
      const name = `${path} at ${viewport.width}px, font ${fontSize}px`;
      await openPage(path, viewport);
      const devTools = await page.context().newCDPSession(page);
      await devTools.send("Page.setFontSizes", { fontSizes: { standard: fontSize } });
      const send = page.locator("button[type=submit]");
      // Its place in the form, because a click can scroll the page. The mouse goes away, because the
      // button lifts under it.
      const getPlace = async () => {
        await page.mouse.move(0, 0);
        await page.waitForTimeout(200);
        return send.evaluate((button) => {
          const { left, top, width } = button.getBoundingClientRect();
          const form = button.form.getBoundingClientRect();
          return { left, top: top - form.top, width, formHeight: form.height };
        });
      };
      const before = await getPlace();
      const letGo = await holdRequests(page, api);
      await page.getByLabel(label).fill("My cat");
      await send.click();
      await card("Sending…").waitFor();
      // It is pressed down while it sends, so its top is lower.
      const { top, ...busy } = await getPlace();
      assert.ok(top - before.top <= 4, name);
      assert.deepEqual({ top: before.top, ...busy }, before, `${name}, while it sends`);
      letGo();
      await getSeenText(thanks).waitFor();
      assert.deepEqual(await getPlace(), before, `${name}, after the thanks`);

      await page.unroute(api);
      await page.route(api, (route) => route.abort());
      await page.getByLabel(label).fill("My cat");
      await send.click();
      await getSeenText("Couldn't reach the server.").waitFor();
      assert.deepEqual(await getPlace(), before, `${name}, after an error`);
      await page.context().close();
    }
  }
});

test("a message under a field does not move the button below it", async () => {
  for (const [path, button, message] of [
    ["/suggest", "Send it", "First, write your idea."],
    ["/report", "Send it", "First, write what went wrong."],
    ["/admin", "Log in", "Write the password first."],
  ]) {
    await openPage(path, PHONE);
    // The button is as wide as its words, so it waits for the font.
    await page.evaluate(() => document.fonts.ready);
    const before = await card(button).boundingBox();
    await card(button).click();
    await getSeenText(message).waitFor();
    // The mouse lies on the button, which lifts it.
    await page.mouse.move(0, 0);
    await page.waitForTimeout(200);
    assert.deepEqual(await card(button).boundingBox(), before, path);
    await page.context().close();
  }
});

test("after a text is sent, a button leads back to the game", async () => {
  for (const [path, label, , thanks] of TEXT_FORMS) {
    await openPage(path, SMALL_PHONE);
    const back = page.getByRole("link", { name: "Back to the game" });
    assert.equal(await back.count(), 0, "before");
    await page.getByLabel(label).fill("My cat");
    await card("Send it").click();
    await getSeenText(thanks).waitFor();
    await back.click();
    await waitForFocus("First question?");
    await page.context().close();
  }
});

test("a double tap on Send it sends once and keeps the thanks, and an empty press later asks for text", async () => {
  for (const [path, label, api, thanks] of TEXT_FORMS) {
    await openPage(path);
    let sent = 0;
    // Not the server: it takes only ten texts an hour, and the tests above sent some.
    await page.route(api, (route) => {
      sent += 1;
      return route.fulfill({ status: 201, json: {} });
    });
    await page.getByLabel(label).fill("My cat");
    await card("Send it").click();
    await getSeenText(thanks).waitFor();
    await card("Send it").click();
    await page.waitForTimeout(200);
    assert.equal(await getSeenText(thanks).count(), 1, path);
    assert.equal(await getSeenText(/^First, /).count(), 0, path);

    await page.waitForTimeout(2000);
    await card("Send it").click();
    await getSeenText(/^First, /).waitFor();
    assert.equal(await getSeenText(thanks).count(), 0, path);
    assert.equal(sent, 1, path);
    await page.context().close();
  }
});
