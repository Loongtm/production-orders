import test from "node:test";
import assert from "node:assert/strict";
import { openOrders, validate, priority } from "../server/orders.js";
import { makeApp } from "../server/app.js";
const valid = { productName: " Plate ", quantity: 500, dueDate: "2028-02-29" };
test("leap day accepted, impossible dates rejected", () => {
  assert.equal(validate(valid), undefined);
  for (const dueDate of ["2027-02-29", "2028-04-31", "12/02/2028", null])
    assert.ok(validate({ ...valid, dueDate }));
});
test("only positive integer units up to a million", () => {
  for (const quantity of ["2", 0, -1, 1.5, 1000001])
    assert.ok(validate({ ...valid, quantity }));
});
test("reject blank or oversized product names", () => {
  for (const productName of ["   ", "a".repeat(101), null])
    assert.ok(validate({ ...valid, productName }));
});
test("urgency considers both lead time and volume, excluding completed work", () => {
  assert.equal(priority(valid, "2028-02-28"), 82);
  assert.equal(priority({ ...valid, quantity: 1500 }, "2028-03-01"), 100);
  assert.equal(priority(valid, "2028-02-01"), 10);
  assert.equal(priority({ ...valid, status: "Completed" }, "2028-02-27"), null);
});
test("pagination, stable filtering, IDs and overdue exclusion", (t) => {
  const store = openOrders(":memory:", true);
  t.after(() => store.db.close());
  assert.equal(store.list({ page: "2" }).orders[0].id, 1040);
  assert.equal(store.list({ q: "po-1048" }).total, 1);
  assert.equal(store.list({ status: "Overdue" }).total, 2);
  assert.equal(store.list({ status: "Pending", q: "enclosure" }).total, 1);
  assert.equal(store.list({ page: "-1" }), null);
  assert.equal(store.list({ sort: "due" }).orders[0].id, 1044);
});
test("API enforces login, validation and atomic transitions", async (t) => {
  const store = openOrders();
  const server = makeApp(store, "test-only").listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => {
    server.close();
    store.db.close();
  });
  let token = "";
  const call = (path = "orders", method = "GET", body) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify(body),
    });
  assert.equal((await call()).status, 401);
  assert.equal(
    (await call("login", "POST", { username: "manager", password: "demo" }))
      .status,
    401,
  );
  token = (
    await (
      await call("login", "POST", {
        username: "manager",
        password: "test-only",
      })
    ).json()
  ).token;
  assert.equal(
    (await call("orders", "POST", { ...valid, quantity: 0 })).status,
    400,
  );
  const res = await call("orders", "POST", valid);
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), {
    ...valid,
    productName: "Plate",
    id: 1,
    status: "Pending",
  });
  const update = (status, id = 1) => call("orders/" + id, "PATCH", { status });
  assert.equal((await update("Completed")).status, 409);
  assert.equal((await update("Completed", 888)).status, 404);
  assert.equal((await update("Unknown")).status, 400);
  const both = await Promise.all([
    update("In Progress"),
    update("In Progress"),
  ]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await update("Completed")).status, 200);
  assert.equal((await (await call()).json()).counts.Completed, 1);
});
