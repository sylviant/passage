import dotenv from "dotenv";
import { createApp } from "./app.js";

dotenv.config({ path: "../.env" });

const port = Number(process.env.PORT ?? 3000);

createApp().listen(port, () => {
  console.log(`API sur http://localhost:${port}`);
});