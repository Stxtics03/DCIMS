const express = require("express");
const { authenticate } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { executeSQL } = require("../db/oraclePool");

const router = express.Router();
// AUDITOR+ can read audit log (FR-38 / AC-11)
router.use(authenticate, requireRole("AUDITOR"));

// GET /api/audit-log — Searchable, paginated AUDIT_TRAIL
router.get("/", async (req, res, next) => {
  try {
    const {
      table_name, operation, performed_by,
      start_date, end_date,
      page = 1, per_page = 50,
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(per_page);
    const binds = {};
    const conditions = ["1=1"];

    if (table_name) { conditions.push("table_name = :table_name"); binds.table_name = table_name.toUpperCase(); }
    if (operation)  { conditions.push("operation = :operation");   binds.operation = operation.toUpperCase(); }
    if (performed_by) { conditions.push("LOWER(performed_by) LIKE :performed_by"); binds.performed_by = `%${performed_by.toLowerCase()}%`; }
    if (start_date) { conditions.push("performed_at >= TO_TIMESTAMP(:start_date,'YYYY-MM-DD')"); binds.start_date = start_date; }
    if (end_date)   { conditions.push("performed_at <  TO_TIMESTAMP(:end_date,'YYYY-MM-DD') + 1"); binds.end_date = end_date; }

    const whereClause = conditions.join(" AND ");

    // Count total for pagination
    const countResult = await executeSQL(
      `SELECT COUNT(*) AS total FROM AUDIT_TRAIL WHERE ${whereClause}`,
      binds
    );
    const total = countResult.rows[0].TOTAL;

    // Fetch page
    const dataResult = await executeSQL(
      `SELECT audit_id, table_name, operation, record_pk,
              performed_by, performed_at, old_values, new_values, ip_address
       FROM AUDIT_TRAIL
       WHERE ${whereClause}
       ORDER BY performed_at DESC
       OFFSET :offset ROWS FETCH NEXT :per_page ROWS ONLY`,
      { ...binds, offset, per_page: parseInt(per_page) }
    );

    res.json({
      data: dataResult.rows,
      pagination: {
        total,
        page: parseInt(page),
        per_page: parseInt(per_page),
        pages: Math.ceil(total / parseInt(per_page)),
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
