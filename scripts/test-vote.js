// Check the built game in Chrome with three dilemmas and a fresh database in memory.
import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { chromium } from "playwright-core";

// The server reads its settings at import time.
process.env.DATABASE_FILE = ":memory:";
process.env.NODE_ENV = "test";
const { default: app } = await import("../server/src/app.js");
const { Vote, sequelize } = await import("../server/src/models/index.js");
const { createDilemma } = await import("../server/src/services/dilemmas.js");

// Votes of other players for one option of a dilemma.
function otherVotes(dilemma, position, count) {
  return Array.from({ length: count }, (_, index) => ({
    playerId: `other-player-${position}-${index}`,
    dilemmaId: dilemma.id,
    optionId: dilemma.Options[position].id,
  }));
}

// The answer cards unlock when the tram has driven on to the next dilemma.
async function waitForUnlock(card) {
  await card
    .page()
    .waitForFunction(
      (button) => button.getAttribute("aria-disabled") === "false",
      await card.elementHandle(),
    );
}

test("keyboard votes and rare vote shares", async (t) => {
  t.after(() => sequelize.close());
  await sequelize.sync();
  const tracks = [
    { trackLabel: "2 people", peopleOnTrack: 2 },
    { trackLabel: "1 person", peopleOnTrack: 1 },
  ];
  // 1: the player pulls, 1 of 301. 2: the player does nothing, 301 of 302.
  // 3: the player does nothing like everyone else, 6 of 6. It is the first question again.
  const first = await createDilemma("Two or one?", ...tracks, { key: "classic" });
  const second = await createDilemma("Another two or one?", ...tracks);
  const third = await createDilemma("Two or one, again?", ...tracks, { key: "classic-again" });
  await Vote.bulkCreate([
    ...otherVotes(first, 0, 300),
    ...otherVotes(second, 0, 300),
    ...otherVotes(second, 1, 1),
    ...otherVotes(third, 0, 5),
  ]);

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  await page.route("**/*", (route) => {
    if (new URL(route.request().url()).origin === origin) {
      return route.continue();
    }
    return route.abort();
  });

  let votes = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/votes")) {
      votes += 1;
    }
  });
  await page.goto(`${origin}/play`);
  const leaveIt = page.getByRole("button", { name: /Leave it/i });
  const pull = page.getByRole("button", { name: /Pull it/i });
  const next = page.getByRole("button", { name: /Next dilemma/ });
  const body = page.locator("body");

  await pull.press("Enter");
  await page.getByText("Your pick", { exact: true }).waitFor();
  await t.test("focus stays on the card during the drive", async () => {
    // Chrome can move focus after the first paint of a disabled button.
    const focus = await pull.evaluate(async (button) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return document.activeElement === button ? "picked card" : document.activeElement.tagName;
    });
    assert.equal(focus, "picked card");
    await page.keyboard.press("Enter");
  });

  await next.waitFor();
  assert.equal(votes, 1);
  assert.equal(await next.evaluate((button) => button === document.activeElement), true);
  await t.test("1 vote of 301 shows as less than 1%, and 300 as more than 99%", async () => {
    assert.match(await pull.innerText(), /<1%/);
    assert.match(await pull.ariaSnapshot(), /less than 1%/);
    assert.match(await leaveIt.innerText(), />99%/);
    assert.match(await leaveIt.ariaSnapshot(), /more than 99%/);
    assert.match(await body.innerText(), /Less than 1% of people agree/);
  });

  await page.keyboard.press("Enter");
  await t.test("the answers stay locked while the tram drives on", async () => {
    await leaveIt.press("Enter");
    assert.equal(await page.getByText("Your pick", { exact: true }).count(), 0);
    assert.equal(votes, 1);
  });
  await waitForUnlock(leaveIt);
  await leaveIt.press("Enter");
  await next.waitFor();
  await t.test("301 votes of 302 show as more than 99% in the result", async () => {
    assert.match(await leaveIt.innerText(), />99%/);
    assert.match(await pull.innerText(), /<1%/);
    assert.match(await body.innerText(), /More than 99% of people agree with you\./);
  });

  await page.keyboard.press("Enter");
  await waitForUnlock(leaveIt);
  // After a reload, the page still knows the answer to the first question.
  await page.reload();
  await page.getByText("Two or one, again?").waitFor();
  await leaveIt.press("Enter");
  const seeResults = page.getByRole("button", { name: /See your results/ });
  await seeResults.waitFor();
  assert.equal(votes, 3);
  await t.test("all votes on one option show as 100%", async () => {
    assert.match(await leaveIt.innerText(), /^100%$/m);
    assert.match(await pull.innerText(), /^0%$/m);
    assert.match(await body.innerText(), /100% of people agree with you\./);
  });

  await t.test(
    "the last question says that the answer is another one than at the start",
    async () => {
      assert.match(await body.innerText(), /You changed your mind\./);
      await page.waitForFunction(() =>
        document.querySelector("[role=status]").textContent.includes("You changed your mind."),
      );
    },
  );

  await page.keyboard.press("Enter");
  await page.getByText("All your answers").click();
  await t.test("the end screen shows the line about the first dilemma", async () => {
    assert.match(await body.innerText(), /The first dilemma came back at the end/);
  });
  await t.test("the end screen shows the rare shares", async () => {
    assert.match(await body.innerText(), /Less than 1% agreed/);
    const answers = await page.locator("details").innerText();
    assert.match(answers, /Pull it · less than 1%/);
    assert.match(answers, /Leave it · more than 99%/);
    assert.match(answers, /Leave it · 100%/);
  });

  // The server answers only when the test says so, so the button waits.
  let answerSuggestion;
  const isAnswered = new Promise((resolve) => {
    answerSuggestion = resolve;
  });
  let suggestions = 0;
  await page.route("**/api/suggestions", async (route) => {
    suggestions += 1;
    await isAnswered;
    await route.fulfill({ status: 201, json: {} });
  });
  await page.goto(`${origin}/suggest`);
  await page.getByLabel("Your idea").fill("My cat");
  const send = page.locator("button[type=submit]");
  await send.press("Enter");
  await t.test(
    "a button that waits for the server keeps the focus and takes no press",
    async () => {
      await page.getByRole("button", { name: "Sending…" }).waitFor();
      assert.equal(await send.evaluate((button) => button === document.activeElement), true);
      await page.keyboard.press("Enter");
      answerSuggestion();
      await page.getByRole("button", { name: "Send it" }).waitFor();
      assert.equal(await send.evaluate((button) => button === document.activeElement), true);
      assert.equal(suggestions, 1);
    },
  );
});
