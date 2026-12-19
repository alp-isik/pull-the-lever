// Check the sounds of the built game in Chrome: which one starts, and when. No sound and no warning
// before the first click, the voices of the people with the mouse, the keyboard and a finger, the
// drive with one doll after the other, a leave, the derail and reduced motion, the music, the sound
// button, the volume slider, a hidden tab, and a game without its sound files. Chrome is muted, and
// the script notes each sound that the page starts. It uses a database in memory.
import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

// The server reads its settings at import time.
process.env.DATABASE_FILE = ":memory:";
process.env.NODE_ENV = "test";
const { default: app } = await import("../server/src/app.js");
const { sequelize } = await import("../server/src/models/index.js");
const { createDilemma, updateDilemma } = await import("../server/src/services/dilemmas.js");

const ANSWERS = { top: /Leave it/, bottom: /Pull it/ };
const FIVE_PEOPLE = { label: "5 people", people: 5 };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const MUSIC = "calm-waltz-loop";
// Every file but the music.
const SHORT_SOUND_COUNT = 33;
// How far a sound may be from its moment in the motion: three frames at 60 fps.
const MAX_LATE_MS = 50;
// A level under this is silence.
const SILENCE = 0.0001;
const MUSIC_LEVEL = 0.005;
// The master gain with the slider at the top: the loudest that the game may get.
const MAX_GAIN = 0.75;

let server;
let browser;
let origin;
let dilemma;

function toTrack({ label, people }) {
  return { trackLabel: label, peopleOnTrack: people };
}

before(async () => {
  await sequelize.sync();
  dilemma = await createDilemma("First?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
  await createDilemma("Second?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: "chrome", args: ["--mute-audio"] });
});

after(async () => {
  await browser?.close();
  server?.close();
  await sequelize.close();
});

// Runs in the page before its own scripts. window.started gets each sound that starts, as { name,
// at }, and window.loaded the name of each file that is ready. window.getLevel() is how loud the page
// is right now, window.audio is its AudioContext, and window.master the gain that everything goes
// through.
function watchSounds() {
  window.started = [];
  window.loaded = [];
  const names = new WeakMap();
  const readBytes = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function () {
    const bytes = await readBytes.call(this);
    names.set(bytes, this.url.match(/([^/]+)-[^/]{8}\.mp3$/)?.[1]);
    return bytes;
  };
  const decode = OfflineAudioContext.prototype.decodeAudioData;
  OfflineAudioContext.prototype.decodeAudioData = async function (bytes) {
    const name = names.get(bytes);
    const buffer = await decode.call(this, bytes);
    names.set(buffer, name);
    window.loaded.push(name);
    return buffer;
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...when) {
    window.started.push({ name: names.get(this.buffer), at: performance.now() });
    return start.apply(this, when);
  };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (target, ...rest) {
    if (target instanceof AudioDestinationNode) {
      window.audio = this.context;
      window.master = this;
      const meter = new AnalyserNode(this.context);
      connect.call(this, meter);
      window.getLevel = () => {
        const samples = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(samples);
        return Math.max(...samples.map(Math.abs));
      };
    }
    return connect.call(this, target, ...rest);
  };
}

// A new player on the Play page, or on another path. prepare changes the browser context before the
// page opens. page.messages: what the console of the page says.
async function openPage({
  path = "/play",
  top = FIVE_PEOPLE,
  bottom = FIVE_PEOPLE,
  prepare = () => {},
  ...device
} = {}) {
  await updateDilemma(dilemma.id, "First?", toTrack(top), toTrack(bottom));
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...device });
  await context.addInitScript(watchSounds);
  await prepare(context);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.messages = [];
  page.errors = [];
  page.on("console", (message) => {
    // The next tram loads before it drives in, and Chrome finds that early.
    if (!message.text().includes("was preloaded using link preload")) {
      page.messages.push(message.text());
    }
  });
  page.on("pageerror", (error) => page.errors.push(error.message));
  await page.goto(origin + path);
  return page;
}

// Opens the Play page with every sound loaded, and clicks next to everything, so the browser allows
// sound and the music starts.
async function openLoudPage(options) {
  const page = await openPage(options);
  await getAnswer(page, "top").waitFor();
  await page.waitForFunction((music) => window.loaded.includes(music), MUSIC);
  await page.mouse.click(5, 400);
  await waitForSound(page, MUSIC);
  await forgetSounds(page);
  return page;
}

async function closePage(page) {
  assert.deepEqual(page.messages, []);
  assert.deepEqual(page.errors, []);
  await page.context().close();
}

function getAnswer(page, side) {
  return page.getByRole("button", { name: ANSWERS[side] });
}

function getNextButton(page) {
  return page.getByRole("button", { name: /Next dilemma/ });
}

function waitForSound(page, name) {
  return page.waitForFunction(
    (name) => window.started.some((sound) => sound.name.startsWith(name)),
    name,
  );
}

function waitForMusicLevel(page) {
  return page.waitForFunction((level) => window.getLevel() > level, MUSIC_LEVEL);
}

function forgetSounds(page) {
  return page.evaluate(() => {
    window.started = [];
  });
}

function getSounds(page) {
  return page.evaluate(() => window.started);
}

function getKind({ name }) {
  return name.replace(/-\d$/, "");
}

// The kinds of the sounds so far: "hit" for hit-1, hit-2 and hit-3.
async function getKinds(page) {
  return (await getSounds(page)).map(getKind);
}

function findSounds(sounds, kind) {
  return sounds.filter((sound) => getKind(sound) === kind);
}

function assertAt(sound, ms) {
  const late = Math.round(sound.at - ms);
  assert.ok(Math.abs(late) <= MAX_LATE_MS, `${sound.name} comes ${late} ms after its moment`);
}

// Votes with the mouse and waits for the end of the drive. Returns the sounds, when the tram sets
// off, and when it hits each doll, in milliseconds from the first frame of the motion.
async function vote(page, side) {
  await getAnswer(page, side).click();
  const motion = await page.evaluate(async (side) => {
    const animations = document.getAnimations();
    const tram = animations.find(({ effect }) => effect.target.matches(".scene-tram-move"));
    // A hit doll stops to tremble at the touch.
    const hits = animations.filter(
      ({ effect }) =>
        effect.target.matches(`.scene-doll[data-side="${side}"]`) &&
        effect.getTiming().duration === 1,
    );
    await tram.ready;
    return {
      startTime: tram.startTime,
      tramStart: tram.effect.getTiming().delay,
      hitTimes: hits.map(({ effect }) => effect.getTiming().delay).sort((a, b) => a - b),
    };
  }, side);
  await getNextButton(page).waitFor();
  await page.waitForTimeout(2500);
  const sounds = await getSounds(page);
  return { ...motion, sounds: sounds.map(({ name, at }) => ({ name, at: at - motion.startTime })) };
}

test("no sound and no warning before the first click, then the music from the Play button", async () => {
  const page = await openPage({ path: "/" });
  await page.waitForFunction((count) => window.loaded.length === count, SHORT_SOUND_COUNT);
  await page.mouse.move(5, 300);
  assert.deepEqual(await getSounds(page), []);
  assert.deepEqual(page.messages, []);
  await page.getByRole("link", { name: "Play", exact: true }).press("Enter");
  await waitForSound(page, MUSIC);
  assert.deepEqual(await getKinds(page), ["click", MUSIC]);
  await waitForMusicLevel(page);
  // Another page: the music fades out.
  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await page.waitForFunction((silence) => window.getLevel() < silence, SILENCE);
  await closePage(page);
});

test("the mouse on an answer and away: fear, then relief, never the same file twice", async () => {
  const page = await openLoudPage();
  for (let round = 0; round < 4; round++) {
    await getAnswer(page, "top").hover();
    await page.waitForTimeout(500);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(700);
  }
  const sounds = await getSounds(page);
  const oneRound = ["group-scared", "group-relieved"];
  assert.deepEqual(sounds.map(getKind), [...oneRound, ...oneRound, ...oneRound, ...oneRound]);
  for (const kind of oneRound) {
    const files = findSounds(sounds, kind).map(({ name }) => name);
    assert.ok(files.every((file, index) => file !== files[index - 1]));
  }
  await closePage(page);
});

test("the voice starts with the hands", async () => {
  const page = await openLoudPage({ top: { label: "Your mom", people: 1 } });
  await page.evaluate(() => {
    const group = document.querySelector('.scene-round .scene-dolls[data-side="top"]');
    const watcher = new MutationObserver(() => {
      window.handsAt = performance.now();
    });
    watcher.observe(group, { attributeFilter: ["data-face"] });
  });
  await getAnswer(page, "top").hover();
  await waitForSound(page, "woman-scared");
  const [voice] = await getSounds(page);
  assertAt(voice, await page.evaluate(() => window.handsAt));
  await closePage(page);
});

test("a fast mouse over both answers makes only a few sounds", async () => {
  const page = await openLoudPage();
  const top = await getAnswer(page, "top").boundingBox();
  const bottom = await getAnswer(page, "bottom").boundingBox();
  const y = top.y + top.height / 2;
  for (let sweep = 0; sweep < 8; sweep++) {
    await page.mouse.move(top.x - 20, y);
    await page.mouse.move(bottom.x + bottom.width + 20, y, { steps: 12 });
  }
  await page.waitForTimeout(800);
  const sounds = await getSounds(page);
  assert.ok(sounds.length >= 2);
  assert.ok(sounds.every(({ at }, index) => index === 0 || at - sounds[index - 1].at >= 390));
  // The mouse is away, so the last one is relief.
  assert.equal(getKind(sounds.at(-1)), "group-relieved");
  await closePage(page);
});

test("the keyboard focus on each answer, and an answer with Enter", async () => {
  const page = await openLoudPage({
    top: { label: "1 baby", people: 1 },
    bottom: { label: "Your dog", people: 1 },
  });
  await getAnswer(page, "top").focus();
  await page.waitForTimeout(600);
  await page.keyboard.press("Tab");
  await page.waitForTimeout(600);
  assert.deepEqual(await getKinds(page), ["baby-scared", "dog-scared"]);
  await page.keyboard.press("Enter");
  await waitForSound(page, "hit");
  const kinds = await getKinds(page);
  assert.ok(kinds.includes("lever"));
  assert.ok(!kinds.some((kind) => kind.endsWith("relieved")));
  await closePage(page);
});

test("a finger on an answer: one voice of fear, and no relief at the tap", async () => {
  const page = await openLoudPage(PHONE);
  const devTools = await page.context().newCDPSession(page);
  const box = await getAnswer(page, "top").boundingBox();
  const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await devTools.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
  // Longer than the shortest time between two voices.
  await page.waitForTimeout(450);
  assert.deepEqual(await getKinds(page), ["group-scared"]);
  await devTools.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.getByText("Your pick").waitFor();
  await page.waitForTimeout(600);
  const voices = (await getKinds(page)).filter((kind) => kind.startsWith("group"));
  assert.deepEqual(voices, ["group-scared"]);
  await closePage(page);
});

test("a thing has no voice", async () => {
  const page = await openLoudPage({ bottom: { label: "Bag of money", people: 1 } });
  await getAnswer(page, "bottom").hover();
  await page.waitForTimeout(600);
  assert.deepEqual(await getSounds(page), []);
  await closePage(page);
});

test("a pull: the lever, the bell, the rails and a hit for each of 5 dolls", async () => {
  const page = await openLoudPage();
  const { sounds, tramStart, hitTimes } = await vote(page, "bottom");
  const [lever] = findSounds(sounds, "lever");
  assert.ok(lever.at > 100 && lever.at < tramStart);
  assertAt(findSounds(sounds, "bell")[0], tramStart);
  assertAt(findSounds(sounds, "rails-loop")[0], tramStart);
  const hits = findSounds(sounds, "hit");
  assert.equal(hits.length, 5);
  hits.forEach((hit, index) => assertAt(hit, hitTimes[index]));
  assert.ok(hits.every(({ name }, index) => name !== hits[index - 1]?.name));
  assert.equal(findSounds(sounds, "group-relieved").length, 0);

  // The tram drives on: the rails again, with no second bell.
  await forgetSounds(page);
  await getNextButton(page).click();
  await page.waitForTimeout(600);
  assert.deepEqual(await getKinds(page), ["click", "rails-loop"]);
  await closePage(page);
});

test("a leave has no lever", async () => {
  const page = await openLoudPage({ top: { label: "1 stranger", people: 1 } });
  const { sounds, tramStart, hitTimes } = await vote(page, "top");
  assert.equal(findSounds(sounds, "lever").length, 0);
  assertAt(findSounds(sounds, "bell")[0], tramStart);
  assert.equal(findSounds(sounds, "hit").length, 1);
  assertAt(findSounds(sounds, "hit")[0], hitTimes[0]);
  await closePage(page);
});

test("the derail: one crash, and no hits", async () => {
  const page = await openLoudPage({ bottom: { label: "2 passengers", people: 2 } });
  const { sounds, hitTimes } = await vote(page, "bottom");
  const crashes = findSounds(sounds, "derail");
  assert.equal(crashes.length, 1);
  // The sound starts with the hop off the rails, 0.2 seconds before the tram lands.
  assertAt(crashes[0], hitTimes[0] - 200);
  assert.equal(findSounds(sounds, "hit").length, 0);
  await closePage(page);
});

test("with reduced motion there is no drive: no bell and no rails", async () => {
  const page = await openLoudPage({
    reducedMotion: "reduce",
    bottom: { label: "Your mom", people: 1 },
  });
  await getAnswer(page, "bottom").hover();
  await waitForSound(page, "woman-scared");
  await getAnswer(page, "bottom").click();
  await page.waitForTimeout(1000);
  const kinds = await getKinds(page);
  assert.deepEqual(kinds.sort(), ["click", "hit", "lever", "woman-scared"]);
  await closePage(page);
});

test("the sound button: all off at once, saved for the next visit, and on again", async () => {
  const page = await openLoudPage();
  const turnOff = page.getByRole("button", { name: "Turn the sound off" });
  const turnOn = page.getByRole("button", { name: "Turn the sound on" });
  await waitForMusicLevel(page);
  await turnOff.click();
  await page.waitForTimeout(400);
  assert.ok((await page.evaluate(() => window.getLevel())) < SILENCE);
  await forgetSounds(page);
  await getAnswer(page, "bottom").hover();
  await page.waitForTimeout(500);
  assert.deepEqual(await getSounds(page), []);

  // After a reload it stays off, and no sound file loads.
  await page.reload();
  await turnOn.waitFor();
  await page.getByRole("button", { name: /Switch to/ }).click();
  await page.waitForTimeout(1000);
  assert.deepEqual(await getSounds(page), []);
  assert.deepEqual(await page.evaluate(() => window.loaded), []);

  await turnOn.click();
  await waitForSound(page, MUSIC);
  await waitForMusicLevel(page);
  await page.reload();
  await turnOff.waitFor();
  await closePage(page);
});

function getSlider(page) {
  return page.getByRole("slider", { name: "Volume" });
}

// Waits until the master gain has come to what the slider says.
async function waitForGain(page, gain) {
  await page.waitForFunction((gain) => Math.abs(window.master.gain.value - gain) < 0.002, gain);
}

// A place on the slider: 0 is its left end, 1 its right end.
async function getSliderPoint(page, share) {
  const box = await getSlider(page).boundingBox();
  return { x: box.x + 18 + share * (box.width - 36), y: box.y + box.height / 2 };
}

for (const saved of [null, "500", "-1", "loud"]) {
  test(`a saved volume of ${saved}: the sound is as loud as the files allow, and no louder`, async () => {
    const page = await openLoudPage({
      prepare: (context) =>
        context.addInitScript((saved) => {
          if (saved !== null) {
            localStorage.setItem("volume", saved);
          }
        }, saved),
    });
    assert.equal(await page.evaluate(() => window.master.gain.value), MAX_GAIN);
    await page.getByRole("button", { name: "Turn the sound off" }).focus();
    await getSlider(page).press("ArrowRight");
    await page.waitForTimeout(300);
    assert.equal(await getSlider(page).inputValue(), "100");
    assert.ok((await page.evaluate(() => window.master.gain.value)) <= MAX_GAIN);
    await closePage(page);
  });
}

test("the volume with the keyboard, and after a reload", async () => {
  const page = await openLoudPage();
  const turnOff = page.getByRole("button", { name: "Turn the sound off" });
  const turnOn = page.getByRole("button", { name: "Turn the sound on" });
  assert.equal(await getSlider(page).count(), 0, "the slider shows before anybody asks for it");
  await turnOff.focus();
  await page.keyboard.press("Tab");
  assert.ok(await getSlider(page).evaluate((slider) => slider === document.activeElement));
  for (let press = 0; press < 10; press++) {
    await page.keyboard.press("ArrowLeft");
  }
  assert.equal(await getSlider(page).getAttribute("aria-valuetext"), "50%");
  await waitForGain(page, MAX_GAIN / 4);

  await turnOff.press("Enter");
  assert.equal(await getSlider(page).inputValue(), "0");
  await waitForGain(page, 0);
  await page.reload();
  await turnOn.focus();
  assert.equal(await getSlider(page).inputValue(), "0");
  await turnOn.press("Enter");
  assert.equal(await getSlider(page).inputValue(), "50");
  await waitForGain(page, MAX_GAIN / 4);

  // The slider alone turns it off and on too.
  await getSlider(page).press("Home");
  await turnOn.waitFor();
  await getSlider(page).press("ArrowRight");
  await turnOff.waitFor();
  await waitForGain(page, MAX_GAIN * 0.05 ** 2);
  await closePage(page);
});

test("the mouse: the slider stays open during a drag, and moves nothing in the header", async () => {
  const page = await openLoudPage();
  const turnOff = page.getByRole("button", { name: "Turn the sound off" });
  const getHeader = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("header, header a, header button")].map((part) => {
        const { x, width, height } = part.getBoundingClientRect();
        return [x, width, height];
      }),
    );
  const headerBefore = await getHeader();
  await turnOff.hover();
  await getSlider(page).waitFor();
  assert.deepEqual(await getHeader(), headerBefore);

  // Step by step, as a hand does it: the way from the button must not close it.
  const right = await getSliderPoint(page, 1);
  const left = await getSliderPoint(page, 0);
  await page.mouse.move(right.x, right.y, { steps: 15 });
  await page.mouse.down();
  await page.mouse.move(right.x - 20, right.y + 200, { steps: 5 });
  assert.equal(await getSlider(page).count(), 1);
  await page.mouse.move(left.x - 40, left.y + 200, { steps: 10 });
  assert.equal(await getSlider(page).inputValue(), "0");
  await page.mouse.up();
  await waitForGain(page, 0);

  // Back to the volume from before the slide.
  await page.getByRole("button", { name: "Turn the sound on" }).click();
  assert.equal(await getSlider(page).inputValue(), "100");
  await waitForGain(page, MAX_GAIN);
  await page.mouse.click(5, 400);
  await getSlider(page).waitFor({ state: "hidden" });
  await closePage(page);
});

test("a finger: a tap on the button shows the slider, and a slide sets the volume", async () => {
  const page = await openLoudPage({ ...PHONE, viewport: { width: 320, height: 568 } });
  await page.getByRole("button", { name: "Turn the sound off" }).tap();
  await getSlider(page).waitFor();
  await waitForGain(page, 0);
  const slider = await getSlider(page).boundingBox();
  assert.ok(slider.x >= 0 && slider.x + slider.width <= 320);
  const theme = await page.getByRole("button", { name: /Switch to/ }).boundingBox();
  assert.ok(slider.y >= theme.y + theme.height);

  const devTools = await page.context().newCDPSession(page);
  const from = await getSliderPoint(page, 0);
  const to = await getSliderPoint(page, 0.5);
  const send = (type, touchPoints) =>
    devTools.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", [from]);
  for (let step = 1; step <= 5; step++) {
    await send("touchMove", [{ x: from.x + ((to.x - from.x) * step) / 5, y: from.y }]);
  }
  await send("touchEnd", []);
  assert.equal(await getSlider(page).inputValue(), "50");
  await waitForGain(page, MAX_GAIN / 4);
  await page.getByRole("button", { name: "Turn the sound off" }).waitFor();
  await closePage(page);
});

test("a hidden tab is silent, and the music goes on when it is back", async () => {
  const page = await openLoudPage();
  const setHidden = (isHidden) =>
    page.evaluate((isHidden) => {
      Object.defineProperty(document, "hidden", { value: isHidden, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, isHidden);
  await getAnswer(page, "bottom").click();
  await setHidden(true);
  await page.waitForFunction(() => window.audio.state === "suspended");
  await forgetSounds(page);
  await getNextButton(page).waitFor();
  assert.deepEqual(await getSounds(page), []);
  await setHidden(false);
  await waitForMusicLevel(page);
  await closePage(page);
});

// What a page can lack, and how to take it away before it opens.
const LACKS = {
  "no sound file": (context) => context.route("**/*.mp3", (route) => route.abort()),
  "a wrong answer for each sound file": (context) =>
    context.route("**/*.mp3", (route) => route.fulfill({ status: 404, body: "Not found" })),
  "no Web Audio": (context) =>
    context.addInitScript(() => {
      delete window.AudioContext;
    }),
};

for (const [name, prepare] of Object.entries(LACKS)) {
  test(`${name}: the game plays on in silence`, async () => {
    const page = await openPage({ prepare });
    await getAnswer(page, "bottom").hover();
    await getAnswer(page, "bottom").click();
    await getNextButton(page).click();
    await page.getByText("Second?").waitFor();
    await page.getByRole("button", { name: "Turn the sound off" }).click();
    await page.getByRole("button", { name: "Turn the sound on" }).click();
    await page.getByRole("slider", { name: "Volume" }).press("ArrowLeft");
    assert.deepEqual(await getSounds(page), []);
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });
}

test("the browser may keep a sound file for a year", async () => {
  const page = await openPage({ path: "/" });
  const response = await page.waitForResponse(/\.mp3$/);
  assert.match(response.headers()["cache-control"], /max-age=31536000, immutable/);
  assert.equal(response.headers()["content-type"], "audio/mpeg");
  await closePage(page);
});
