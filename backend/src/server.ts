import { config } from "./config.js";
import { createApp } from "./app.js";
import { demarrerPlanificateur } from "./jobs/scheduler.js";

createApp().listen(config.PORT, () => {
  console.log(`API sur http://localhost:${config.PORT}`);
});
demarrerPlanificateur();