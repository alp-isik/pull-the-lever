import app from "./app.js";
import config, { checkRequiredSettings } from "./config.js";
import { setFastWrites } from "./db/connection.js";
import { sequelize } from "./models/index.js";
import { addNewStarterDilemmas } from "./services/dilemmas.js";

checkRequiredSettings();

await setFastWrites();

// Create the tables and the indexes that do not exist yet.
await sequelize.sync();

const addedCount = await addNewStarterDilemmas();
if (addedCount > 0) {
  console.log(`Added ${addedCount} starter dilemmas.`);
}

// Express 5 passes a failed listen, like a port in use, to this callback.
const server = app.listen(config.port, (error) => {
  if (error) {
    console.error(`Could not listen on port ${config.port}: ${error.message}`);
    process.exit(1); // 1 tells the shell or a process manager that the start failed
  }
  console.log(`Server runs on http://localhost:${config.port}`);
});

// A hosting proxy keeps its connections to the server open, often for 60 seconds, and sends the next
// request over one of them. With the 5 seconds of Node.js, the server can close one at the moment that
// a vote arrives on it, and the vote is lost. So the server waits longer than the proxy.
server.keepAliveTimeout = 65_000;

// A host sends this signal before it stops the server, for example for a new version. The server takes
// no new requests, answers the open ones, and closes the database.
process.on("SIGTERM", () => {
  server.close(async () => {
    await sequelize.close();
    process.exit(0);
  });
});
