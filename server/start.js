import { mkdirSync } from "node:fs";
import { makeApp } from "./app.js";
import { openOrders } from "./orders.js";
const {
  PORT = 3000,
  HOST = "127.0.0.1",
  MANAGER_PASSWORD,
  DATA_DIR = "data",
} = process.env;
if (!MANAGER_PASSWORD && HOST !== "127.0.0.1")
  throw Error("Set MANAGER_PASSWORD before enabling network access.");
mkdirSync(DATA_DIR, { recursive: true });
makeApp(openOrders(DATA_DIR + "/orders.db", true), MANAGER_PASSWORD).listen(
  Number(PORT),
  HOST,
  () => console.log("Listening on http://" + HOST + ":" + PORT),
);
