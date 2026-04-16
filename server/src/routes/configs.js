const express = require("express");
const multer = require("multer");
const { authenticate } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { executeSQL } = require("../db/oraclePool");
const { pinEncryptedBlob, getFromIPFS } = require("../services/ipfsService");

const router = express.Router();
router.use(authenticate, requireRole("ENGINEER"));

// Receive encrypted blobs as binary in memory (max 50 MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

// ============================================================
// POST /api/configs/upload
// Body: multipart/form-data with fields:
//   - encryptedBlob (file binary)
//   - node_id
//   - plaintext_hash (SHA-256 hex of original file)
//   - notes (optional)
// ============================================================
router.post("/upload", upload.single("encryptedBlob"), async (req, res, next) => {
  try {
    const { node_id, plaintext_hash, notes } = req.body;

    if (!req.file || !node_id || !plaintext_hash) {
      return res.status(400).json({
        error: "encryptedBlob, node_id, and plaintext_hash are required",
      });
    }

    // Validate node exists
    const nodeCheck = await executeSQL(
      "SELECT node_id FROM NODES WHERE node_id = :node_id AND status != 'DECOMMISSIONED'",
      { node_id: parseInt(node_id) }
    );
    if (!nodeCheck.rows.length) {
      return res.status(404).json({ error: "Node not found or decommissioned" });
    }

    // Pin encrypted blob to IPFS via Pinata (FR-24)
    const cid = await pinEncryptedBlob(
      req.file.buffer,
      `dcims-node-${node_id}-config-${Date.now()}`
    );

    // Insert snapshot record to Oracle (AC-07)
    // version is auto-set by TRG_SNAPSHOT_VERSION
    await executeSQL(
      `INSERT INTO CONFIG_SNAPSHOTS
         (node_id, version, ipfs_cid, plaintext_hash, file_size_bytes, uploaded_by, notes)
       VALUES
         (:node_id, 0, :ipfs_cid, :plaintext_hash, :file_size_bytes, :uploaded_by, :notes)`,
      {
        node_id: parseInt(node_id),
        ipfs_cid: cid,
        plaintext_hash,
        file_size_bytes: req.file.size,
        uploaded_by: req.user.oracleUserId,
        notes: notes || null,
      }
    );

    res.status(201).json({
      message: "Config snapshot stored on IPFS and recorded in Oracle",
      ipfs_cid: cid,
      plaintext_hash,
      file_size_bytes: req.file.size,
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// GET /api/configs/:nodeId — Version history for a node
// ============================================================
router.get("/:nodeId", async (req, res, next) => {
  try {
    const nodeId = parseInt(req.params.nodeId);
    if (isNaN(nodeId)) return res.status(400).json({ error: "Invalid node ID" });

    const result = await executeSQL(
      `SELECT cs.snapshot_id, cs.version, cs.ipfs_cid, cs.plaintext_hash,
              cs.file_size_bytes, cs.uploaded_at, cs.notes,
              u.full_name AS uploaded_by_name, u.wallet_address
       FROM CONFIG_SNAPSHOTS cs
       LEFT JOIN USERS u ON u.user_id = cs.uploaded_by
       WHERE cs.node_id = :nodeId
       ORDER BY cs.version DESC`,
      { nodeId }
    );

    // Add drift indicator: flag where hash changed from previous version
    const rows = result.rows.map((row, idx, arr) => ({
      ...row,
      CONFIG_DRIFTED: idx < arr.length - 1 && row.PLAINTEXT_HASH !== arr[idx + 1].PLAINTEXT_HASH,
    }));

    res.json({ data: rows, count: rows.length });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// GET /api/configs/ipfs/:cid — Retrieve encrypted blob from IPFS
// The frontend decrypts it using the WebCrypto key derived from wallet signature
// ============================================================
router.get("/ipfs/:cid", async (req, res, next) => {
  try {
    const { cid } = req.params;
    const encryptedBuffer = await getFromIPFS(cid);

    res.set({
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${cid}.enc"`,
      "Content-Length": encryptedBuffer.length,
    });
    res.send(encryptedBuffer);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
