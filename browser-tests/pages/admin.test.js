// The admin page: its code, its forms and its lists.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ADMIN_PASSWORD } from "../../scripts/start-game.js";
import { card, getSeenText, LAPTOP, openPage, origin, page, PHONE, SMALL_PHONE } from "./player.js";

async function logIn() {
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASSWORD);
  await card("Log in").click();
  await page.getByRole("tab", { name: "Add a dilemma" }).waitFor();
}

test("the code of the admin page loads only there, and says so when it does not", async () => {
  await openPage("/");
  const urls = [];
  page.on("request", (request) => urls.push(request.url()));
  await page.goto(`${origin}/play`);
  await page.getByText("First question?").waitFor();
  assert.deepEqual(
    urls.filter((url) => url.includes("AdminPage")),
    [],
  );

  await page.route("**/AdminPage-*.js", (route) => route.abort());
  await page.goto(`${origin}/admin`);
  await page.getByText("The trolley is off the rails.").waitFor();
  await page.unroute("**/AdminPage-*.js");
  await card("Load it again").click();
  await page.getByLabel("Password", { exact: true }).waitFor();
});

test("what the admin writes is still there after the session ends", async () => {
  await openPage("/admin");
  await logIn();
  await page.getByRole("tab", { name: "Add a dilemma" }).click();
  await page.getByLabel("The dilemma").fill("A long text");
  await page.getByLabel("Who is on this track?").first().fill("1 cat");
  await page.getByLabel("Who is on this track?").last().fill("1 dog");
  await page.context().clearCookies();
  await card("Add to the game").click();
  await page.locator("main").getByText("Your session ended. Log in again.").waitFor();
  assert.equal(await page.getByLabel("The dilemma").isVisible(), false);

  await logIn();
  assert.equal(await page.getByLabel("The dilemma").inputValue(), "A long text");
  await card("Add to the game").click();
  await page.getByText("Added. It is dilemma 3").first().waitFor();

  await card("Log out").click();
  await page.getByLabel("Password", { exact: true }).waitFor();
  assert.equal(await page.getByLabel("The dilemma").count(), 0);
});

test("after a failed delete, the admin sees the list as it is now", async () => {
  await openPage("/admin");
  await logIn();
  await card("Delete dilemma 1").click();
  // Another tab is faster.
  const [{ id }] = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  const deleted = await page.request.delete(`${origin}/api/admin/dilemmas/${id}`);
  assert.equal(deleted.status(), 204);
  await card(/^Delete dilemma$/).click();
  await page.locator("main").getByText("This dilemma does not exist.").waitFor();
  await page.getByText("First question?").waitFor({ state: "detached" });
  await page.getByRole("tab", { name: "Dilemmas (1)" }).waitFor();
});

test("a dilemma that is gone already leaves the list, also when the list does not load again", async () => {
  await openPage("/admin");
  await logIn();
  await card("Delete dilemma 1").click();
  // Another tab is faster, and then the lists do not load.
  const [{ id }] = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  await page.request.delete(`${origin}/api/admin/dilemmas/${id}`);
  await page.route("**/api/admin/suggestions", (route) => route.abort());
  await card(/^Delete dilemma$/).click();
  await page.locator("main").getByText("This dilemma does not exist.").waitFor();
  await page.getByText("First question?").waitFor({ state: "detached" });
  await page.getByRole("tab", { name: "Dilemmas (1)" }).waitFor();
  assert.equal(await page.getByText("Deleting…").count(), 0);
  // The focus is on the next row, which is the first one now.
  const focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  assert.equal(focused, "Delete dilemma 1");
});

test("the admin buttons say which dilemma, and why an edit has to wait", async () => {
  await openPage("/admin", PHONE);
  await logIn();
  await card("Edit dilemma 1").click();
  const otherEdit = card("Edit dilemma 2");
  assert.equal(await otherEdit.getAttribute("aria-disabled"), "true");
  assert.equal(await otherEdit.getAttribute("title"), "Close the open form first");
  await otherEdit.click({ force: true });
  assert.equal(await page.getByText("Edit dilemma 2.").count(), 0);

  const save = await card("Save changes").boundingBox();
  const cancel = await card("Cancel").boundingBox();
  assert.ok(save.y < cancel.y || (save.y === cancel.y && save.x < cancel.x));
});

test("the admin form keeps a long paste whole, says how much too long it is, and does not send it", async () => {
  await openPage("/admin");
  await logIn();
  await page.getByRole("tab", { name: "Add a dilemma" }).click();
  let sent = 0;
  page.on("request", (request) => {
    sent += request.method() === "POST" ? 1 : 0;
  });
  const text = page.getByLabel("The dilemma");
  const [mainTrack, sideTrack] = await page.getByLabel("Who is on this track?").all();
  for (const [field, length, message] of [
    [text, 212, "Too long by 12 characters."],
    [mainTrack, 31, "Too long by 1 character."],
  ]) {
    await field.focus();
    await page.keyboard.insertText("x".repeat(length));
    assert.equal((await field.inputValue()).length, length);
    await getSeenText(message).waitFor();
    assert.equal(await field.getAttribute("aria-invalid"), "true");
  }
  await sideTrack.fill("1 dog");
  await card("Add to the game").click();
  assert.equal(await text.evaluate((box) => box === document.activeElement), true);
  await text.fill("Fine");
  await card("Add to the game").click();
  assert.equal(await mainTrack.evaluate((box) => box === document.activeElement), true);
  assert.equal(sent, 0);
  await mainTrack.fill("1 cat");
  await card("Add to the game").click();
  await page.getByText("Added. It is dilemma 3").first().waitFor();
  assert.equal(sent, 1);
});

test("an error of the server does not move the button of an admin form", async () => {
  const errorTexts = ["Could not reach the server.", "Wrong password."];
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE]) {
    const name = `${viewport.width}px`;
    await openPage("/admin", viewport);
    const getPlace = async (button) => {
      await page.mouse.move(0, 0);
      await page.waitForTimeout(200);
      return card(button).evaluate((element) => {
        const { left, top } = element.getBoundingClientRect();
        const form = element.form.getBoundingClientRect();
        return { left, top: top - form.top, formHeight: form.height };
      });
    };
    const logInPlace = await getPlace("Log in");
    await page.getByLabel("Password", { exact: true }).fill("not the password");
    await card("Log in").click();
    await getSeenText(errorTexts[1]).waitFor();
    assert.deepEqual(
      await getPlace("Log in"),
      logInPlace,
      `the login with a wrong password, ${name}`,
    );
    await page.locator("#alert-announcer").getByText(errorTexts[1]).waitFor({ state: "attached" });
    await page.route("**/api/admin/login", (route) => route.abort());
    await card("Log in").click();
    await getSeenText(errorTexts[0]).waitFor();
    assert.deepEqual(await getPlace("Log in"), logInPlace, `the login without a server, ${name}`);
    await page.unroute("**/api/admin/login");

    await logIn();
    await page.getByRole("tab", { name: "Add a dilemma" }).click();
    await page.getByLabel("The dilemma").fill("A text");
    await page.getByLabel("Who is on this track?").first().fill("1 cat");
    await page.getByLabel("Who is on this track?").last().fill("1 dog");
    const addPlace = await getPlace("Add to the game");
    await page.route("**/api/admin/dilemmas", (route) => route.abort());
    await card("Add to the game").click();
    await getSeenText(errorTexts[0]).waitFor();
    assert.deepEqual(await getPlace("Add to the game"), addPlace, `the dilemma form, ${name}`);
    if (viewport !== SMALL_PHONE) {
      await page.context().close();
    }
  }
});
