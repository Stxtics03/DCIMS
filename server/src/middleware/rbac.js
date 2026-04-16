/**
 * RBAC (Role-Based Access Control) Middleware
 *
 * Role hierarchy: ADMIN > ENGINEER > AUDITOR
 *
 * Usage:
 *   router.get('/nodes', authenticate, requireRole('ENGINEER'), handler)
 *   router.post('/nodes', authenticate, requireRole('ADMIN'), handler)
 */

const ROLE_LEVELS = {
  AUDITOR:  1,
  ENGINEER: 2,
  ADMIN:    3,
};

/**
 * Middleware factory: requires the user to have at least the specified role level.
 *
 * @param {string} minimumRole - 'ADMIN' | 'ENGINEER' | 'AUDITOR'
 */
function requireRole(minimumRole) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const userLevel    = ROLE_LEVELS[req.user.role]    || 0;
    const requiredLevel = ROLE_LEVELS[minimumRole] || 0;

    if (userLevel < requiredLevel) {
      return res.status(403).json({
        error: `Insufficient permissions. Required: ${minimumRole}, your role: ${req.user.role}`,
      });
    }

    next();
  };
}

/**
 * Middleware: requires EXACT role match (not hierarchy).
 * Used for AUDITOR-only endpoints.
 */
function requireExactRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    if (req.user.role !== role) {
      return res.status(403).json({ error: `This endpoint requires role: ${role}` });
    }
    next();
  };
}

module.exports = { requireRole, requireExactRole };
