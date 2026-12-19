import express from "express";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { validate, stages } from "./orders.js";
export function makeApp(store, password) {
  const app = express(),
    secret = randomBytes(32);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "8kb" }));
  const fail = (res, status, error) => res.status(status).json({ error });
  app.get("/api/config", (_, res) => res.json({ demo: !password }));
  app.post(
    "/api/login",
    rateLimit({
      limit: 15,
      windowMs: 60000,
      skipSuccessfulRequests: true,
      message: { error: "Try again in one minute." },
    }),
    (req, res) => {
      const { username, password: input } = req.body || {};
      const expected = Buffer.from(password || "demo"),
        given = Buffer.from(typeof input === "string" ? input : "");
      if (
        username !== "manager" ||
        expected.length !== given.length ||
        !timingSafeEqual(expected, given)
      )
        return fail(res, 401, "Invalid username or password.");
      res.json({
        token: jwt.sign({ sub: "manager" }, secret, {
          expiresIn: "2h",
          algorithm: "HS256",
        }),
      });
    },
  );
  app.use("/api", (req, res, next) => {
    try {
      jwt.verify(
        (req.get("authorization") || "").replace(/^Bearer /, ""),
        secret,
        { algorithms: ["HS256"] },
      );
    } catch {
      return fail(res, 401, "Please sign in again.");
    }
    next();
  });
  app.get("/api/orders", (req, res) => {
    const result = store.list(req.query);
    return result
      ? res.json(result)
      : fail(res, 400, "Invalid filter, page or sort.");
  });
  app.post("/api/orders", (req, res) => {
    const error = validate(req.body);
    if (error) return fail(res, 400, error);
    res.status(201).json(store.create(req.body));
  });
  app.patch("/api/orders/:id", (req, res) => {
    const { id } = req.params,
      status = req.body?.status;
    if (
      !/^[1-9]\d*$/.test(id) ||
      !Number.isSafeInteger(+id) ||
      !stages.slice(1).includes(status)
    )
      return fail(res, 400, "Invalid order ID or target status.");
    const updated = store.advance(+id, status);
    if (updated) return res.json(updated);
    return store.db.prepare("SELECT id FROM orders WHERE id=?").get(+id)
      ? fail(
          res,
          409,
          "Order changed or transition unavailable. Refresh the list.",
        )
      : fail(res, 404, "Order not found.");
  });
  app.use("/api", (_, res) => fail(res, 404, "Unknown endpoint."));
  app.use(express.static("dist"));
  app.use((err, req, res, next) =>
    fail(
      res,
      err.status || 500,
      err.status === 400
        ? "Invalid JSON."
        : err.status === 413
          ? "Request too large."
          : "Server error.",
    ),
  );
  return app;
}
