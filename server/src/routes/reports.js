const express = require("express");
const { authenticate } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { executeCursor, executeSQL } = require("../db/oraclePool");
const oracledb = require("oracledb");

const router = express.Router();
router.use(authenticate, requireRole("ADMIN"));

// ============================================================
// GET /api/reports/capacity
// Query params: dc_id, start_date (YYYY-MM-DD), end_date, format (json|csv)
// ============================================================
router.get("/capacity", async (req, res, next) => {
  try {
    const { dc_id, start_date, end_date, format } = req.query;

    const rows = await executeCursor(
      `BEGIN
         :cursor := PKG_REPORTS.capacity_report(:dc_id, TO_DATE(:start_date,'YYYY-MM-DD'), TO_DATE(:end_date,'YYYY-MM-DD'));
       END;`,
      {
        cursor:     { dir: oracledb.BIND_OUT, type: oracledb.CURSOR },
        dc_id:      dc_id ? parseInt(dc_id) : null,
        start_date: start_date || new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0],
        end_date:   end_date   || new Date().toISOString().split("T")[0],
      }
    );

    if (format === "csv") {
      return sendCSV(res, rows, "capacity_report");
    }
    res.json({ data: rows, count: rows.length });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// GET /api/reports/uptime
// ============================================================
router.get("/uptime", async (req, res, next) => {
  try {
    const { dc_id, start_date, end_date, format } = req.query;

    const rows = await executeCursor(
      `BEGIN
         :cursor := PKG_REPORTS.uptime_report(:dc_id, TO_DATE(:start_date,'YYYY-MM-DD'), TO_DATE(:end_date,'YYYY-MM-DD'));
       END;`,
      {
        cursor:     { dir: oracledb.BIND_OUT, type: oracledb.CURSOR },
        dc_id:      dc_id ? parseInt(dc_id) : null,
        start_date: start_date || new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0],
        end_date:   end_date   || new Date().toISOString().split("T")[0],
      }
    );

    if (format === "csv") return sendCSV(res, rows, "uptime_report");
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// GET /api/reports/incidents
// ============================================================
router.get("/incidents", async (req, res, next) => {
  try {
    const { start_date, end_date, format } = req.query;

    const rows = await executeCursor(
      `BEGIN
         :cursor := PKG_REPORTS.incident_report(TO_DATE(:start_date,'YYYY-MM-DD'), TO_DATE(:end_date,'YYYY-MM-DD'));
       END;`,
      {
        cursor:     { dir: oracledb.BIND_OUT, type: oracledb.CURSOR },
        start_date: start_date || new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0],
        end_date:   end_date   || new Date().toISOString().split("T")[0],
      }
    );

    if (format === "csv") return sendCSV(res, rows, "incident_report");
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// GET /api/reports/sla/:slaId
// ============================================================
router.get("/sla/:slaId", async (req, res, next) => {
  try {
    const slaId = parseInt(req.params.slaId);
    const { format } = req.query;

    const rows = await executeCursor(
      `BEGIN :cursor := PKG_REPORTS.sla_compliance_report(:sla_id); END;`,
      {
        cursor: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR },
        sla_id: slaId,
      }
    );

    if (format === "csv") return sendCSV(res, rows, `sla_${slaId}_compliance`);
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// Helper: Convert rows array to CSV response
// ============================================================
function sendCSV(res, rows, filename) {
  if (!rows.length) {
    res.set("Content-Type", "text/csv");
    return res.send("");
  }

  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(","),
    ...rows.map(row =>
      headers.map(h => {
        const val = row[h];
        if (val === null || val === undefined) return "";
        const str = String(val);
        return str.includes(",") || str.includes('"') || str.includes("\n")
          ? `"${str.replace(/"/g, '""')}"`
          : str;
      }).join(",")
    ),
  ];

  res.set({
    "Content-Type": "text/csv",
    "Content-Disposition": `attachment; filename="${filename}_${new Date().toISOString().split("T")[0]}.csv"`,
  });
  res.send(csvLines.join("\n"));
}

module.exports = router;
