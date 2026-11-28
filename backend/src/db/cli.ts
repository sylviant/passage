import { migrate } from "./migrate.js";
import { seed } from "./seed.js";
import { seedDemo } from "./seed-demo.js";
import { pool } from "./pool.js";

const commande = process.argv[2];
try {
  if (commande === "migrate") await migrate();
  else if (commande === "seed") await seed();
  else if (commande === "demo") await seedDemo();
  else if (commande === "setup") {
    await migrate();
    await seed();
    await seedDemo();
  } else {
    console.error("Usage : migrate | seed | demo | setup");
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}