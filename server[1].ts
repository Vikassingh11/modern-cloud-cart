import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("cloudcart.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL,
    category TEXT,
    image TEXT
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    total REAL NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER,
    product_id INTEGER,
    quantity INTEGER,
    price REAL,
    FOREIGN KEY(order_id) REFERENCES orders(id),
    FOREIGN KEY(product_id) REFERENCES products(id)
  );
`);

// Seed data if empty
const productCount = db.prepare("SELECT COUNT(*) as count FROM products").get() as { count: number };
if (productCount.count === 0) {
  const insert = db.prepare("INSERT INTO products (name, description, price, category, image) VALUES (?, ?, ?, ?, ?)");
  insert.run("Cloud Pro Laptop", "High-performance laptop for developers.", 1299.99, "Electronics", "https://picsum.photos/seed/laptop/400/300");
  insert.run("Wireless Mouse", "Ergonomic wireless mouse with precision tracking.", 49.99, "Accessories", "https://picsum.photos/seed/mouse/400/300");
  insert.run("Mechanical Keyboard", "RGB backlit mechanical keyboard.", 89.99, "Accessories", "https://picsum.photos/seed/keyboard/400/300");
  insert.run("4K Monitor", "Ultra-wide 4K monitor for immersive experience.", 399.99, "Electronics", "https://picsum.photos/seed/monitor/400/300");
  insert.run("Noise Cancelling Headphones", "Premium sound quality with active noise cancellation.", 199.99, "Audio", "https://picsum.photos/seed/headphones/400/300");
  insert.run("Smart Watch", "Track your fitness and stay connected.", 149.99, "Wearables", "https://picsum.photos/seed/watch/400/300");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/products", (req, res) => {
    const products = db.prepare("SELECT * FROM products").all();
    res.json(products);
  });

  app.get("/api/products/:id", (req, res) => {
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
    if (product) res.json(product);
    else res.status(404).json({ error: "Product not found" });
  });

  // Auth Routes
  app.post("/api/auth/signup", (req, res) => {
    const { email, password, name } = req.body;
    try {
      const info = db.prepare("INSERT INTO users (email, password, name) VALUES (?, ?, ?)").run(email, password, name);
      const user = { id: info.lastInsertRowid, email, name };
      res.json({ success: true, user });
    } catch (error) {
      res.status(400).json({ error: "Email already exists" });
    }
  });

  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare("SELECT id, email, name FROM users WHERE email = ? AND password = ?").get(email, password) as any;
    if (user) {
      res.json({ success: true, user });
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  app.post("/api/orders", (req, res) => {
    const { items, total, userId } = req.body;
    
    const info = db.prepare("INSERT INTO orders (user_id, total) VALUES (?, ?)").run(userId || null, total);
    const orderId = info.lastInsertRowid;

    const insertItem = db.prepare("INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)");
    for (const item of items) {
      insertItem.run(orderId, item.id, item.quantity, item.price);
    }

    res.json({ success: true, orderId });
  });

  // Mock DevOps Metrics
  app.get("/api/metrics", (req, res) => {
    res.json({
      cpu_usage: (Math.random() * 30 + 10).toFixed(2) + "%",
      memory_usage: (Math.random() * 40 + 20).toFixed(2) + "%",
      active_connections: Math.floor(Math.random() * 100),
      uptime: process.uptime().toFixed(0) + "s",
      k8s_status: "Healthy",
      docker_containers: 3
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
