const express = require("express");
const { authenticate } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { executeSQL } = require("../db/oraclePool");
const { supabaseAdmin } = require("../db/supabaseAdmin");
const oracledb = require("oracledb");

const router = express.Router();
router.use(authenticate, requireRole("ENGINEER"));

// GET /api/incidents — Open incidents
router.get("/", async (req, res, next) => {
  try {
    const { status, severity, node_id } = req.query;

    let sql = `SELECT * FROM VW_OPEN_INCIDENTS WHERE 1=1`;
    const binds = {};

    if (status) { sql += ` AND status = :status`; binds.status = status; }
    if (severity) { sql += ` AND severity = :severity`; binds.severity = severity; }
    if (node_id) { sql += ` AND node_id = :node_id`; binds.node_id = parseInt(node_id); }

    const result = await executeSQL(sql, binds);
    res.json({ data: result.rows, count: result.rows.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/incidents/all — All incidents (for history)
router.get("/all", async (req, res, next) => {
  try {
    const { node_id } = req.query;
    const binds = {};
    let where = node_id ? `WHERE i.node_id = :node_id` : "";
    if (node_id) binds.node_id = parseInt(node_id);

    const result = await executeSQL(`
      SELECT i.*, n.hostname AS node_hostname, r.rack_label,
             ur.full_name AS raised_by_name, ua.full_name AS assigned_to_name
      FROM INCIDENTS i
      LEFT JOIN NODES n ON n.node_id = i.node_id
      LEFT JOIN RACKS r ON r.rack_id = NVL(n.rack_id, i.rack_id)
      LEFT JOIN USERS ur ON ur.user_id = i.raised_by
      LEFT JOIN USERS ua ON ua.user_id = i.assigned_to
      ${where}
      ORDER BY i.raised_at DESC
      FETCH FIRST 200 ROWS ONLY
    `, binds);

    res.json({ data: result.rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/incidents — Create incident
router.post("/", async (req, res, next) => {
  try {
    const { title, description, severity, node_id, rack_id } = req.body;

    if (!title || !severity) {
      return res.status(400).json({ error: "title and severity are required" });
    }
    if (!["P1", "P2", "P3", "P4"].includes(severity)) {
      return res.status(400).json({ error: "severity must be P1, P2, P3, or P4" });
    }

    const result = await executeSQL(
      `INSERT INTO INCIDENTS (title, description, severity, status, node_id, rack_id, raised_by)
       VALUES (:title, :description, :severity, 'OPEN', :node_id, :rack_id, :raised_by)
       RETURNING incident_id INTO :incident_id`,
      {
        title,
        description: description || null,
        severity,
        node_id: node_id || null,
        rack_id: rack_id || null,
        raised_by: req.user.oracleUserId,
        incident_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );

    const newId = result.outBinds.incident_id[0];

    // P1 incidents: broadcast to all via Supabase (FR-32)
    if (severity === "P1") {
      await supabaseAdmin.channel("incidents").send({
        type: "broadcast",
        event: "P1_INCIDENT",
        payload: { incident_id: newId, title, node_id },
      });

      // Also create an alert entry
      await supabaseAdmin.from("alerts").insert({
        node_id: node_id || null,
        alert_type: "INCIDENT_P1",
        message: `P1 Incident raised: ${title}`,
        severity: "CRITICAL",
      });
    }

    res.status(201).json({ message: "Incident created", incident_id: newId });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/incidents/:id — Update incident status/assignment
router.patch("/:id", async (req, res, next) => {
  try {
    const incidentId = parseInt(req.params.id);
    const { status, assigned_to, note } = req.body;

    // Get current status for audit log
    const current = await executeSQL(
      `SELECT status FROM INCIDENTS WHERE incident_id = :incidentId`,
      { incidentId }
    );
    if (!current.rows.length) {
      return res.status(404).json({ error: "Incident not found" });
    }

    const oldStatus = current.rows[0].STATUS;
    const extraFields = status === "RESOLVED" ? ", resolved_at = SYSTIMESTAMP" : "";

    // Build dynamic UPDATE
    const updates = [];
    const binds = { incidentId };

    if (status) {
      updates.push(`status = :status${extraFields}`);
      binds.status = status;
    }
    if (assigned_to !== undefined) {
      updates.push("assigned_to = :assigned_to");
      binds.assigned_to = assigned_to || null;
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    await executeSQL(
      `UPDATE INCIDENTS SET ${updates.join(", ")} WHERE incident_id = :incidentId`,
      binds
    );

    // Write to INCIDENT_LOG for every status change (AC-09)
    if (status) {
      await executeSQL(
        `INSERT INTO INCIDENT_LOG (incident_id, changed_by, old_status, new_status, note)
         VALUES (:incidentId, :changed_by, :old_status, :new_status, :note)`,
        {
          incidentId,
          changed_by: req.user.oracleUserId,
          old_status: oldStatus,
          new_status: status,
          note: note || null,
        }
      );
    }

    res.json({ message: "Incident updated", incident_id: incidentId });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
