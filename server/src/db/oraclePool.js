const oracledb = require("oracledb");

// Use OBJECT output format for all queries
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

// Thick mode is required for Oracle 21c features
// Adjust lib_dir to your Oracle Instant Client path
try {
  oracledb.initOracleClient({
    lib_dir: process.env.ORACLE_INSTANT_CLIENT_PATH || undefined,
  });
} catch (err) {
  // Already initialized, or using thin mode fallback
  if (!err.message.includes("already been initialized")) {
    console.warn("Oracle client init warning:", err.message);
  }
}

let pool;

/**
 * Initialize the Oracle connection pool.
 * Called once on server startup.
 */
async function initOraclePool() {
  if (process.env.MOCK_MODE === 'true') {
    console.log("⚠️ MOCK_MODE is true. Bypassing Oracle pool creation.");
    return null;
  }
  pool = await oracledb.createPool({
    user:             process.env.ORACLE_USER,
    password:         process.env.ORACLE_PASSWORD,
    connectString:    process.env.ORACLE_CONNECTION_STRING,
    poolMin:          2,
    poolMax:          10,
    poolIncrement:    1,
    poolTimeout:      60,
    queueTimeout:     5000,
    stmtCacheSize:    30,
  });

  console.log(`Oracle pool created (min=${pool.poolMin} max=${pool.poolMax})`);
  return pool;
}

/**
 * Get a connection from the pool.
 * Always release() after use, ideally in a finally block.
 */
async function getConnection() {
  if (!pool) {
    throw new Error("Oracle pool not initialized. Call initOraclePool() first.");
  }
  return pool.getConnection();
}

/**
 * Execute a SQL statement and return results.
 * Automatically acquires and releases a connection.
 *
 * @param {string} sql      - SQL query string with :bind parameters
 * @param {object} binds    - Bind parameters object
 * @param {object} opts     - oracledb execute options
 * @returns {object}        - { rows, outBinds, rowsAffected, metaData }
 */
async function executeSQL(sql, binds = {}, opts = {}) {
  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(sql, binds, {
      autoCommit: true,
      ...opts,
    });
    return result;
  } finally {
    if (conn) {
      try { await conn.close(); } catch (e) { console.error("Conn close error:", e); }
    }
  }
}

/**
 * Execute a PL/SQL function that returns a SYS_REFCURSOR.
 * Returns the rows from the cursor as an array of objects.
 *
 * @param {string} plsql    - PL/SQL block with cursor bind
 * @param {object} binds    - Bind parameters including cursor OUT bind
 */
async function executeCursor(plsql, binds) {
  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(plsql, binds, { autoCommit: false });
    const cursor = result.outBinds.cursor;
    const rows = await cursor.getRows(1000); // max 1000 rows
    await cursor.close();
    return rows;
  } finally {
    if (conn) {
      try { await conn.close(); } catch (e) { console.error("Conn close error:", e); }
    }
  }
}

/**
 * Close the pool gracefully (called on SIGTERM/SIGINT).
 */
async function closeOraclePool() {
  if (pool) {
    await pool.close(10); // 10 second drain timeout
    pool = null;
    console.log("Oracle pool closed.");
  }
}

module.exports = { initOraclePool, getConnection, executeSQL, executeCursor, closeOraclePool };
