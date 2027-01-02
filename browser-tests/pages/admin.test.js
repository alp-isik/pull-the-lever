// The admin page: its code, its forms and its lists.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ADMIN_PASSWORD } from "../../scripts/start-game.js";
import { LAPTOP, PHONE, SMALL_PHONE } from "../helpers/screens.js";
import { holdRequests } from "../helpers/steps.js";
import { card, getFocusedText, getSeenText, openPage, origin, page } from "./player.js";

async function logIn() {
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASSWORD);
  await card("Log in").click();
  await page.getByRole("tab", { name: "Add a dilemma" }).waitFor();
}

// Keeps the answer of the next request to an address, until the test calls the function that comes back.
async function holdNextAnswer(address) {
  let letGo;
  const isFree = new Promise((resolve) => {
    letGo = resolve;
  });
  await page.route(
    address,
    async (route) => {
      const response = await route.fetch();
      await isFree;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  return letGo;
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
  await page.getByText("Added. It's dilemma 3").first().waitFor();

  await card("Log out").click();
  await page.getByLabel("Password", { exact: true }).waitFor();
  assert.equal(await page.getByLabel("The dilemma").count(), 0);
});

test("a session that ends during an edit keeps the edit, and the focus is on the heading", async () => {
  await openPage("/admin");
  await logIn();
  await card("Edit dilemma 1").click();
  await page.getByLabel("The dilemma").first().fill("Changed question?");
  await page.context().clearCookies();
  await card("Save changes").click();
  await getSeenText("Your session ended. Log in again.").waitFor();
  assert.equal(await getFocusedText(), "Admin");

  await logIn();
  assert.equal(await getFocusedText(), "Admin");
  assert.equal(await page.getByLabel("The dilemma").first().inputValue(), "Changed question?");
  await card("Save changes").click();
  await getSeenText("Changed question?").waitFor();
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
  assert.match(await getFocusedText(), /^In play order/);
});

test("after a delete the focus is on the heading of the list, also when that was the last row", async () => {
  await openPage("/admin");
  await logIn();
  for (const left of [1, 0]) {
    await card("Delete dilemma 1").click();
    await card(/^Delete dilemma$/).click();
    await page.getByRole("tab", { name: `Dilemmas (${left})` }).waitFor();
    assert.match(await getFocusedText(), /^In play order/);
  }
});

// The addresses of the deletes that the page sends from now on.
function watchDeletes() {
  const deletes = [];
  page.on("request", (request) => {
    if (request.method() === "DELETE") {
      deletes.push(request.url());
    }
  });
  return deletes;
}

async function getMiddle(button) {
  await button.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await button.boundingBox();
  return [x + width / 2, y + height / 2];
}

for (const viewport of [LAPTOP, PHONE]) {
  test(`a double tap on the trash can only asks, on ${viewport.width}px`, async () => {
    await openPage("/admin", viewport);
    await logIn();
    const deletes = watchDeletes();
    await page.mouse.dblclick(...(await getMiddle(card("Delete dilemma 1"))));
    await page.waitForTimeout(300);
    assert.equal(await page.getByText("Delete this dilemma and its votes?").count(), 1);
    assert.deepEqual(deletes, []);
  });

  test(`a double tap on the red Delete deletes one dilemma, on ${viewport.width}px`, async () => {
    await openPage("/admin", viewport);
    await logIn();
    const deletes = watchDeletes();
    await card("Delete dilemma 1").click();
    const spot = await getMiddle(card(/^Delete dilemma$/));
    // The second tap comes while the server still works.
    const letGo = await holdNextAnswer("**/api/admin/dilemmas/*");
    await page.mouse.dblclick(...spot);
    await card("Deleting…").waitFor();
    letGo();
    await page.getByRole("tab", { name: "Dilemmas (1)" }).waitFor();
    // One more, when the next dilemma has taken the place of the first one.
    await page.mouse.click(...spot);
    await page.waitForTimeout(300);
    assert.equal(deletes.length, 1);
    await getSeenText("Second question?").waitFor();
  });
}

test("an error of a delete stays when the lists of the login before it arrive", async () => {
  await openPage("/admin");
  await logIn();
  await page.context().clearCookies();
  await card("Delete dilemma 1").click();
  await card(/^Delete dilemma$/).click();
  await getSeenText("Your session ended. Log in again.").waitFor();

  const letGo = await holdNextAnswer("**/api/admin/suggestions");
  await logIn();
  // Not only once: the end of the last route would also let the held answer go.
  await page.route("**/api/admin/dilemmas/*", (route) => route.abort());
  await card("Delete dilemma 1").click();
  await card(/^Delete dilemma$/).click();
  await getSeenText("Couldn't reach the server.").waitFor();
  letGo();
  await page.waitForTimeout(300);
  assert.equal(await getSeenText("Couldn't reach the server.").count(), 1);
});

test("a list that comes late does not bring a deleted dilemma back", async () => {
  await openPage("/admin");
  await logIn();
  const letGo = await holdNextAnswer("**/api/admin/suggestions");
  const dilemmasAnswer = page.waitForResponse("**/api/dilemmas");
  await page.route("**/api/admin/dilemmas/*", (route) => route.abort(), { times: 1 });
  await card("Delete dilemma 1").click();
  await card(/^Delete dilemma$/).click();
  await getSeenText("Couldn't reach the server.").waitFor();
  await dilemmasAnswer;

  await card("Delete dilemma 2").click();
  await card(/^Delete dilemma$/).click();
  await page.getByText("Second question?").waitFor({ state: "detached" });
  letGo();
  await page.waitForTimeout(500);
  assert.equal(await page.getByText("Second question?").count(), 0);
  assert.equal(await page.getByText("First question?").count(), 1);
});

test("a delete takes a message out of its own list, and the other list stays", async () => {
  await openPage("/admin");
  for (const address of ["suggestions", "reports"]) {
    for (const text of [`First of the ${address}`, `Second of the ${address}`]) {
      const sent = await page.request.post(`${origin}/api/${address}`, { data: { text } });
      assert.equal(sent.status(), 201);
    }
  }
  await logIn();
  for (const { tab, kind, otherTab } of [
    { tab: "Suggestions", kind: "suggestion", otherTab: "Reports (2)" },
    { tab: "Reports", kind: "report", otherTab: "Suggestions (1)" },
  ]) {
    await page.getByRole("tab", { name: `${tab} (2)` }).click();
    await card(`Delete ${kind} 1`).click();
    await card(new RegExp(`^Delete ${kind}$`)).click();
    await page.getByRole("tab", { name: `${tab} (1)` }).waitFor();
    await page.getByRole("tab", { name: otherTab }).waitFor();
    await getSeenText(`Second of the ${kind}s`).waitFor();
    assert.equal(await page.getByText(`First of the ${kind}s`).count(), 0);
  }
});

test("a delete that ends after the logout brings no list back", async () => {
  await openPage("/admin");
  await logIn();
  const letGo = await holdNextAnswer("**/api/admin/dilemmas/*");
  await card("Delete dilemma 1").click();
  await card(/^Delete dilemma$/).click();
  await card("Log out").click();
  await page.getByLabel("Password", { exact: true }).waitFor();
  letGo();
  await page.waitForTimeout(300);
  assert.equal(await page.getByText("Second question?").count(), 0);
  await logIn();
  await page.getByRole("tab", { name: "Dilemmas (1)" }).waitFor();
});

test("lists that come after the logout stay off the page", async () => {
  await openPage("/admin");
  const letGo = await holdNextAnswer("**/api/admin/reports");
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASSWORD);
  await card("Log in").click();
  await card("Log out").click();
  await page.getByLabel("Password", { exact: true }).waitFor();
  letGo();
  await page.waitForTimeout(500);
  assert.equal(await page.getByText("First question?").count(), 0);
});

test("a list that the server refuses after the logout says nothing on the login form", async () => {
  await openPage("/admin");
  const letGo = await holdRequests(page, "**/api/admin/reports");
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASSWORD);
  await card("Log in").click();
  await card("Log out").click();
  await page.getByLabel("Password", { exact: true }).waitFor();
  const refused = page.waitForResponse("**/api/admin/reports");
  letGo();
  assert.equal((await refused).status(), 401);
  await page.waitForTimeout(300);
  assert.equal(await page.getByText("Your session ended.").count(), 0);
});

test("a dilemma that was saved, but whose answer got lost, shows in the list", async () => {
  await openPage("/admin");
  await logIn();
  await page.getByRole("tab", { name: "Add a dilemma" }).click();
  await page.getByLabel("The dilemma").fill("Third question?");
  await page.getByLabel("Who is on this track?").first().fill("1 cat");
  await page.getByLabel("Who is on this track?").last().fill("1 dog");
  await page.route("**/api/admin/dilemmas", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await card("Add to the game").click();
  await getSeenText("Couldn't reach the server.").waitFor();
  await page.getByRole("tab", { name: "Dilemmas (3)" }).click();
  await getSeenText("Third question?").waitFor();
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
  await page.getByText("Added. It's dilemma 3").first().waitFor();
  assert.equal(sent, 1);
});

test("an error of the server does not move the button of an admin form", async () => {
  const errorTexts = ["Couldn't reach the server.", "Wrong password."];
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
    await page.context().close();
  }
});
