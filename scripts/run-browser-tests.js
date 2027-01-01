// Runs the browser tests, all of them or only those whose path starts with a word: first many files at the same time,
// then alone the ones that measure moments of the motion and the sound, because a busy computer shows its frames late.
// Each file starts a game of its own, on a free port and with a database in memory.
// Run: npm run test:browser, or npm run test:browser -- rewind (or pages/admin)
import { spawnSync } from "node:child_process";
import { globSync } from "node:fs";

const FILES_AT_ONCE = 6;
// The files with these paths run alone. A test that fails only on a busy computer belongs here.
const ALONE = [
  "faces/",
  "pages/slow-pictures.",
  "rewind/film.",
  "sounds/",
  "tram-change/",
  "turnout.",
];

const [part = ""] = process.argv.slice(2);
const files = globSync("browser-tests/**/*.test.js")
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => file.replace("browser-tests/", "").startsWith(part))
  .sort();
if (files.length === 0) {
  throw new Error(`No browser test starts with "${part}".`);
}
const runsAlone = (file) => ALONE.some((part) => file.startsWith(`browser-tests/${part}`));

function runFiles(group, filesAtOnce) {
  // Without a file, Node.js looks for tests by itself.
  if (group.length === 0) {
    return true;
  }
  const args = ["--test", `--test-concurrency=${filesAtOnce}`, ...group];
  return spawnSync(process.execPath, args, { stdio: "inherit" }).status === 0;
}

const isTogetherFine = runFiles(
  files.filter((file) => !runsAlone(file)),
  FILES_AT_ONCE,
);
const isAloneFine = runFiles(files.filter(runsAlone), 1);
process.exitCode = isTogetherFine && isAloneFine ? 0 : 1;
