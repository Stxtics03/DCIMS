const express = require("express");
const { authenticate } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { executeSQL } = require("../db/oraclePool");
const { supabaseAdmin } = require("../db/supabaseAdmin");
const oracledb = require("oracledb");

const router = express.Router();

// All routes require at least ENGINEER role
router.use(authenticate, requireRole("ENGINEER"));

// ============================================================
// GET /api/nodes — List all nodes
// Returns VW_ACTIVE_NODES for standard view; all nodes for ADMIN
// ============================================================
router.get("/", async (req, res, next) => {
  try {
    const view = req.user.role === "ADMIN" ? "VW_ALL_NODES" : "VW_ACTIVE_NODES";
    const result = await executeSQL(`SELECT * FROM ${view} ORDER BY hostname`);
    res.json({ data: result.rows, count: result.rows.length });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// GET /api/nodes/:id — Node detail with latest capacity
// ============================================================
router.get("/:id", async (req, res, next) => {
  try {
    const nodeId = parseInt(req.params.id);
    if (isNaN(nodeId)) return res.status(400).json({ error: "Invalid node ID" });

    // Node info
    const nodeResult = await executeSQL(
      `SELECT n.*, r.rack_label, r.zone AS rack_zone, r.max_units, r.max_power_kw,
              d.dc_name, d.location AS dc_location,
              u.full_name AS created_by_name
       FROM NODES n
       JOIN RACKS r ON r.rack_id = n.rack_id
       JOIN DATACENTERS d ON d.dc_id = r.dc_id
       LEFT JOIN USERS u ON u.user_id = n.created_by
       WHERE n.node_id = :nodeId`,
      { nodeId }
    );

    if (!nodeResult.rows.length) {
      return res.status(404).json({ error: "Node not found" });
    }

    // Latest 30-day capacity history
    const capacityResult = await executeSQL(
      `SELECT snapshot_date, avg_cpu_pct, avg_ram_pct, avg_storage_pct,
              avg_bandwidth_mbps, uptime_minutes
       FROM CAPACITY_HISTORY
       WHERE node_id = :nodeId
       ORDER BY snapshot_date DESC
       FETCH FIRST 30 ROWS ONLY`,
      { nodeId }
    );

    // Associated SLAs
    const slaResult = await executeSQL(
      `SELECT sla_id, client_name, uptime_target_pct, status,
              contract_tx_hash, start_date, end_date
       FROM SLAS WHERE node_id = :nodeId`,
      { nodeId }
    );

    res.json({
      data: {
        node: nodeResult.rows[0],
        capacityHistory: capacityResult.rows,
        slas: slaResult.rows,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// POST /api/nodes — Register new node (ADMIN only)
// ============================================================
router.post("/", requireRole("ADMIN"), async (req, res, next) => {
  try {
    const {
      rack_id, hostname, ip_address, node_type,
      cpu_cores, ram_gb, storage_tb, os,
      rack_unit_start, rack_unit_end,
    } = req.body;

    // Validate required fields
    if (!rack_id || !hostname || !ip_address || !node_type ||
        !cpu_cores || !ram_gb || !storage_tb ||
        !rack_unit_start || !rack_unit_end) {
      return res.status(400).json({ error: "Missing required node fields" });
    }

    const result = await executeSQL(
      `INSERT INTO NODES
         (rack_id, hostname, ip_address, node_type, cpu_cores, ram_gb,
          storage_tb, os, status, rack_unit_start, rack_unit_end, created_by)
       VALUES
         (:rack_id, :hostname, :ip_address, :node_type, :cpu_cores, :ram_gb,
          :storage_tb, :os, 'PROVISIONING', :rack_unit_start, :rack_unit_end, :created_by)
       RETURNING node_id INTO :node_id`,
      {
        rack_id, hostname, ip_address, node_type,
        cpu_cores, ram_gb, storage_tb,
        os: os || null,
        rack_unit_start, rack_unit_end,
        created_by: req.user.oracleUserId,
        node_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );

    const newNodeId = result.outBinds.node_id[0];

    // Create live status row in Supabase (AC-02)
    await supabaseAdmin.from("node_status_live").insert({
      node_id: newNodeId,
      status: "ACTIVE",
      last_heartbeat: new Date().toISOString(),
    });

    res.status(201).json({
      message: "Node registered successfully",
      node_id: newNodeId,
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// PATCH /api/nodes/:id/status — Update node lifecycle status
// ============================================================
router.patch("/:id/status", requireRole("ADMIN"), async (req, res, next) => {
  try {
    const nodeId = parseInt(req.params.id);
    const { status, note } = req.body;

    const validStatuses = ["PROVISIONING", "ACTIVE", "MAINTENANCE", "DECOMMISSIONED"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(", ")}` });
    }

    const extraFields = status === "ACTIVE"
      ? ", commissioned_at = SYSTIMESTAMP"
      : status === "DECOMMISSIONED"
      ? ", decommissioned_at = SYSTIMESTAMP"
      : "";

    await executeSQL(
      `UPDATE NODES SET status = :status${extraFields} WHERE node_id = :nodeId`,
      { status, nodeId }
    );

    // Sync to Supabase Realtime (triggers dashboard badge update - FR-11)
    const liveStatus = status === "DECOMMISSIONED" ? "UNREACHABLE" :
                       status === "MAINTENANCE" ? "MAINTENANCE" : "ACTIVE";

    await supabaseAdmin
      .from("node_status_live")
      .upsert({ node_id: nodeId, status: liveStatus, last_heartbeat: new Date().toISOString() });

    res.json({ message: `Node ${nodeId} status updated to ${status}` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
