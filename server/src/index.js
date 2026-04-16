require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");

// Route imports
const nodesRouter      = require("./routes/nodes");
const racksRouter      = require("./routes/racks");
const incidentsRouter  = require("./routes/incidents");
const slasRouter       = require("./routes/slas");
const configsRouter    = require("./routes/configs");
const reportsRouter    = require("./routes/reports");
const auditLogRouter   = require("./routes/auditLog");

const { initOraclePool, closeOraclePool } = require("./db/oraclePool");

const app = express();
const PORT = process.env.PORT || 4000;

// ============================================================
// Middleware
// ============================================================
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true,
}));
app.use(morgan("combined"));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting — global
const globalLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});
app.use(globalLimit);

// Stricter limit for write endpoints
const writeLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: "Write rate limit exceeded." },
});

// ============================================================
// Health check (no auth required)
// ============================================================
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    version: "1.0.0",
  });
});

// ============================================================
// API Routes
// ============================================================
app.use("/api/nodes",      nodesRouter);
app.use("/api/racks",      racksRouter);
app.use("/api/incidents",  incidentsRouter);
app.use("/api/slas",       slasRouter);
app.use("/api/configs",    configsRouter);
app.use("/api/reports",    reportsRouter);
app.use("/api/audit-log",  auditLogRouter);

// ============================================================
// Global error handler
// ============================================================
app.use((err, req, res, _next) => {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err);

  // Oracle-specific error codes
  if (err.errorNum) {
    if (err.errorNum === 1) {
      return res.status(409).json({ error: "Duplicate record", detail: err.message });
    }
    if (err.errorNum === 2291) {
      return res.status(400).json({ error: "Foreign key violation", detail: err.message });
    }
  }

  const status = err.status || err.statusCode || 500;
  const message = err.message || "Internal server error";
  res.status(status).json({ error: message });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: "Endpoint not found" });
});

// ============================================================
// Start server
// ============================================================
async function start() {
  try {
    await initOraclePool();
    console.log("✅ Oracle connection pool initialized");

    app.listen(PORT, () => {
      console.log(`🚀 DCIMS API running on http://localhost:${PORT}`);
      console.log(`   Environment: ${process.env.NODE_ENV || "development"}`);
    });
  } catch (err) {
    console.error("❌ Failed to start DCIMS API:", err);
    process.exit(1);
  }
}

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("SIGTERM received. Closing Oracle pool...");
  await closeOraclePool();
  process.exit(0);
});

process.on("SIGINT", async () => {
  await closeOraclePool();
  process.exit(0);
});

start();

module.exports = app; // for testing
