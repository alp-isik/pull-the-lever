import config, { checkRequiredSettings } from "./config.js";
import { sequelize } from "./models/index.js";
import { setFastWrites } from "./db/connection.js";
import app from "./app.js";

checkRequiredSettings();

await setFastWrites();

// Create the tables and the indexes that do not exist yet.
await sequelize.sync();

// Express 5 passes a failed listen, like a port in use, to this callback.
app.listen(config.port, (error) => {
  if (error) {
    console.error(`Could not listen on port ${config.port}: ${error.message}`);
    process.exit(1); // 1 tells the shell or a process manager that the start failed
  }
  console.log(`Server runs on http://localhost:${config.port}`);
});
