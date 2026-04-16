const express = require("express");
const { authenticate } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { executeSQL } = require("../db/oraclePool");

const router = express.Router();

router.use(authenticate, requireRole("ENGINEER"));

// GET /api/racks — All racks with capacity summary
router.get("/", async (req, res, next) => {
  try {
    const result = await executeSQL(`
      SELECT
        r.rack_id,
        r.rack_label,
        r.zone,
        r.max_units,
        r.max_power_kw,
        r.created_at,
        d.dc_id,
        d.dc_name,
        d.location AS dc_location,
        COUNT(n.node_id)                             AS node_count,
        SUM(CASE WHEN n.status = 'ACTIVE' THEN 1 ELSE 0 END) AS active_nodes,
        SUM(n.cpu_cores)                             AS total_cpu_cores,
        SUM(n.ram_gb)                                AS total_ram_gb,
        SUM(n.storage_tb)                            AS total_storage_tb,
        MAX(n.rack_unit_end)                         AS units_used
      FROM RACKS r
      JOIN DATACENTERS d ON d.dc_id = r.dc_id
      LEFT JOIN NODES n ON n.rack_id = r.rack_id
        AND n.status != 'DECOMMISSIONED'
      GROUP BY r.rack_id, r.rack_label, r.zone, r.max_units, r.max_power_kw, r.created_at,
               d.dc_id, d.dc_name, d.location
      ORDER BY d.dc_name, r.rack_label
    `);

    res.json({ data: result.rows, count: result.rows.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/racks/:id — Single rack detail
router.get("/:id", async (req, res, next) => {
  try {
    const rackId = parseInt(req.params.id);
    if (isNaN(rackId)) return res.status(400).json({ error: "Invalid rack ID" });

    const [rackResult, nodesResult] = await Promise.all([
      executeSQL(
        `SELECT r.*, d.dc_name, d.location AS dc_location
         FROM RACKS r JOIN DATACENTERS d ON d.dc_id = r.dc_id
         WHERE r.rack_id = :rackId`,
        { rackId }
      ),
      executeSQL(
        `SELECT node_id, hostname, node_type, status, cpu_cores, ram_gb, storage_tb,
                rack_unit_start, rack_unit_end, ip_address
         FROM NODES WHERE rack_id = :rackId ORDER BY rack_unit_start`,
        { rackId }
      ),
    ]);

    if (!rackResult.rows.length) {
      return res.status(404).json({ error: "Rack not found" });
    }

    res.json({ data: { rack: rackResult.rows[0], nodes: nodesResult.rows } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
