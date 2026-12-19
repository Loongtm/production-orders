import { DatabaseSync } from "node:sqlite";
export const stages = ["Pending", "In Progress", "Completed"];
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kuala_Lumpur" }).format(
    new Date(),
  );
export function offset(day, n) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function validate({ productName, quantity, dueDate } = {}) {
  if (
    typeof productName !== "string" ||
    !productName.trim() ||
    productName.trim().length > 100
  )
    return "Enter a product name of 1–100 characters.";
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000000)
    return "Quantity must be a whole number from 1 to 1,000,000.";
  if (
    typeof dueDate !== "string" ||
    !/^[1-9]\d{3}-\d\d-\d\d$/.test(dueDate) ||
    !Number.isFinite(Date.parse(dueDate)) ||
    offset(dueDate, 0) !== dueDate
  )
    return "Enter a valid due date (YYYY-MM-DD).";
}
export function priority(order, day) {
  if (order.status === "Completed") return null;
  const days = (Date.parse(order.dueDate) - Date.parse(day)) / 86400000;
  return Math.round(
    Math.max(0, 80 - 8 * Math.max(0, days)) + Math.min(20, order.quantity / 50),
  );
}
export function openOrders(path = ":memory:", seed = false) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS orders(
 id INTEGER PRIMARY KEY,productName TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 1000000),
 dueDate TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','In Progress','Completed')));
 CREATE INDEX IF NOT EXISTS stage_date ON orders(status,dueDate);
 CREATE INDEX IF NOT EXISTS by_due ON orders(dueDate);`);
  const insert = db.prepare(
    "INSERT INTO orders(productName,quantity,dueDate,status) VALUES(?,?,?,?) RETURNING *",
  );
  if (seed && !db.prepare("SELECT id FROM orders LIMIT 1").get()) {
    const day = today();
    const products = [
      "Rotor Assembly",
      "Aluminium Enclosure",
      "Bearing Housing",
      "Drive Shaft",
      "Steel Base Plate",
      "Mounting Bracket",
      "Valve Body",
      "Gearbox Cover",
      "Copper Busbar",
      "Control Panel",
      "Hydraulic Piston",
      "Motor Flange",
      "Guide Rail",
      "Impeller Hub",
      "Spacer Ring",
      "Shaft Coupling",
      "Cooling Fin",
      "Cable Harness",
      "Seal Carrier",
      "Pump Casing",
      "Torque Arm",
      "Sensor Mount",
      "Conveyor Roller",
      "Spindle Sleeve",
    ];
    db.exec("BEGIN");
    products.forEach((name, i) =>
      db
        .prepare("INSERT INTO orders VALUES(?,?,?,?,?)")
        .run(
          1048 - i,
          name,
          [500, 1200, 350, 800, 240, 640, 1500, 400][i % 8],
          offset(day, [-1, 1, 3, 5, -2, 0, 7, 9, 4, 6, 11, 2][i % 12]),
          stages[[1, 0, 1, 0, 2, 1, 0, 2, 0, 1, 0, 2][i % 12]],
        ),
    );
    db.exec("COMMIT");
  }
  return {
    db,
    create: (o) =>
      insert.get(o.productName.trim(), o.quantity, o.dueDate, stages[0]),
    advance: (id, status) =>
      db
        .prepare(
          "UPDATE orders SET status=? WHERE id=? AND status=? RETURNING *",
        )
        .get(status, id, stages[stages.indexOf(status) - 1]),
    list({ q = "", status = "", page = "1", sort = "newest" }) {
      if (
        typeof q !== "string" ||
        q.length > 100 ||
        !["", ...stages, "Overdue"].includes(status) ||
        !["newest", "due"].includes(sort) ||
        typeof page !== "string" ||
        !/^[1-9]\d{0,6}$/.test(page)
      )
        return null;
      const day = today(),
        limit = 8;
      const clauses = [],
        params = [];
      if (q.trim()) {
        clauses.push(
          "(instr(lower(productName),lower(?)) OR instr('PO-'||id,upper(?)))",
        );
        params.push(q.trim(), q.trim());
      }
      if (status === "Overdue") {
        clauses.push("dueDate<? AND status!='Completed'");
        params.push(day);
      } else if (status) {
        clauses.push("status=?");
        params.push(status);
      }
      const where = clauses.length ? " WHERE " + clauses.join(" AND ") : "";
      const total = db
        .prepare("SELECT count(*) n FROM orders" + where)
        .get(...params).n;
      const pages = Math.max(1, Math.ceil(total / limit)),
        current = Math.min(pages, Number(page));
      const rows = db
        .prepare(
          "SELECT * FROM orders" +
            where +
            " ORDER BY " +
            (sort === "due" ? "dueDate, id DESC" : "id DESC") +
            " LIMIT ? OFFSET ?",
        )
        .all(...params, limit, (current - 1) * limit);
      const counts = db
        .prepare(
          `SELECT count(*) AS 'All',count(*) FILTER(WHERE status='Pending') AS Pending,count(*) FILTER(WHERE status='In Progress') AS 'In Progress', count(*) FILTER(WHERE status='Completed') AS Completed,count(*) FILTER(WHERE status!='Completed' AND dueDate<?) AS Overdue FROM orders`,
        )
        .get(day);
      return {
        orders: rows.map((o) => ({ ...o, priority: priority(o, day) })),
        counts,
        day,
        total,
        page: current,
        pages,
        limit,
      };
    },
  };
}
