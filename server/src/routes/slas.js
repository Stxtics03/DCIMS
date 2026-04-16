const express = require("express");
const { authenticate } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { executeSQL } = require("../db/oraclePool");
const { supabaseAdmin } = require("../db/supabaseAdmin");
const { registerSLA, recordBreach, terminateSLA } = require("../services/contractService");
const oracledb = require("oracledb");

const router = express.Router();
router.use(authenticate, requireRole("ADMIN"));

// GET /api/slas — All SLAs with compliance from VW_SLA_STATUS
router.get("/", async (req, res, next) => {
  try {
    const result = await executeSQL(`SELECT * FROM VW_SLA_STATUS ORDER BY created_at DESC`);
    res.json({ data: result.rows, count: result.rows.length });
  } catch (err) {
    next(err);
  }
});

// POST /api/slas — Create SLA (Oracle INSERT + smart contract registerSLA)
router.post("/", async (req, res, next) => {
  try {
    const {
      node_id, rack_id, client_name,
      uptime_target_pct, response_time_ms, penalty_eth,
      start_date, end_date,
    } = req.body;

    if (!client_name || !uptime_target_pct || !response_time_ms || !penalty_eth ||
        !start_date || !end_date) {
      return res.status(400).json({ error: "Missing required SLA fields" });
    }

    // Step 1: Get next SLA ID without inserting yet
    const seqResult = await executeSQL("SELECT SLA_SEQ.NEXTVAL AS sla_id FROM DUAL");
    const slaId = seqResult.rows[0].SLA_ID;

    // Step 2: Call smart contract to registerSLA on-chain (FR-18)
    const endDateTs = Math.floor(new Date(end_date).getTime() / 1000);
    const penaltyWei = BigInt(Math.round(parseFloat(penalty_eth) * 1e18));

    const { txHash } = await registerSLA(
      slaId, node_id || 0,
      Math.round(uptime_target_pct),
      penaltyWei, endDateTs
    );

    // Step 3: Insert to Oracle with tx hash (AC-05)
    await executeSQL(
      `INSERT INTO SLAS
         (sla_id, node_id, rack_id, client_name, uptime_target_pct,
          response_time_ms, penalty_eth, start_date, end_date,
          contract_tx_hash, status, created_by)
       VALUES
         (:sla_id, :node_id, :rack_id, :client_name, :uptime_target_pct,
          :response_time_ms, :penalty_eth, TO_DATE(:start_date,'YYYY-MM-DD'),
          TO_DATE(:end_date,'YYYY-MM-DD'), :contract_tx_hash, 'ACTIVE', :created_by)`,
      {
        sla_id: slaId,
        node_id: node_id || null,
        rack_id: rack_id || null,
        client_name,
        uptime_target_pct,
        response_time_ms,
        penalty_eth,
        start_date,
        end_date,
        contract_tx_hash: txHash,
        created_by: req.user.oracleUserId,
      }
    );

    res.status(201).json({
      message: "SLA created and registered on-chain",
      sla_id: slaId,
      contract_tx_hash: txHash,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/slas/:id/breach — Record breach (Oracle + blockchain)
router.post("/:id/breach", async (req, res, next) => {
  try {
    const slaId = parseInt(req.params.id);
    const { actual_uptime_pct, breach_duration_min } = req.body;

    if (!actual_uptime_pct || !breach_duration_min) {
      return res.status(400).json({ error: "actual_uptime_pct and breach_duration_min required" });
    }

    // Call contract recordBreach (FR-19)
    const { txHash, blockNumber } = await recordBreach(
      slaId,
      Math.round(actual_uptime_pct),
      breach_duration_min
    );

    // Insert to Oracle SLA_BREACHES (AC-06)
    await executeSQL(
      `INSERT INTO SLA_BREACHES
         (sla_id, detected_at, actual_uptime_pct, breach_duration_min,
          breach_tx_hash, block_number)
       VALUES
         (:sla_id, SYSTIMESTAMP, :actual_uptime_pct, :breach_duration_min,
          :breach_tx_hash, :block_number)`,
      { sla_id: slaId, actual_uptime_pct, breach_duration_min, breach_tx_hash: txHash, block_number: blockNumber }
    );

    // Write SLA_BREACH alert to Supabase
    const slaInfo = await executeSQL(
      "SELECT node_id, client_name FROM SLAS WHERE sla_id = :slaId",
      { slaId }
    );
    if (slaInfo.rows.length) {
      await supabaseAdmin.from("alerts").insert({
        node_id: slaInfo.rows[0].NODE_ID,
        alert_type: "SLA_BREACH",
        message: `SLA breach detected for ${slaInfo.rows[0].CLIENT_NAME}. Actual uptime: ${actual_uptime_pct}%`,
        severity: "CRITICAL",
      });
    }

    res.status(201).json({
      message: "Breach recorded on-chain and in Oracle",
      breach_tx_hash: txHash,
      block_number: blockNumber,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/slas/:id/terminate
router.patch("/:id/terminate", async (req, res, next) => {
  try {
    const slaId = parseInt(req.params.id);
    await terminateSLA(slaId);
    await executeSQL(
      "UPDATE SLAS SET status = 'TERMINATED' WHERE sla_id = :slaId",
      { slaId }
    );
    res.json({ message: `SLA ${slaId} terminated on-chain and in Oracle` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
