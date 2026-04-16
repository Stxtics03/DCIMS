const { createClient } = require("@supabase/supabase-js");

/**
 * JWT Authentication Middleware
 *
 * Verifies the Supabase JWT from the Authorization header.
 * On success, attaches req.user = { id, email, role } to the request.
 */

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }

  const token = authHeader.split(" ")[1];

  try {
    // Verify JWT via Supabase
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    // Fetch role from profiles table
    const { data: profile, error: profileErr } = await supabase
      .from("profiles")
      .select("role, oracle_user_id, wallet_address")
      .eq("id", data.user.id)
      .single();

    if (profileErr || !profile) {
      return res.status(401).json({ error: "User profile not found" });
    }

    // Attach user context to request
    req.user = {
      id:            data.user.id,
      email:         data.user.email,
      role:          profile.role,
      oracleUserId:  profile.oracle_user_id,
      walletAddress: profile.wallet_address,
    };

    next();
  } catch (err) {
    console.error("Auth middleware error:", err);
    return res.status(500).json({ error: "Authentication service error" });
  }
}

module.exports = { authenticate };
