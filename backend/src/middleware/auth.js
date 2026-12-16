const { createClient } = require("@supabase/supabase-js");

async function auth(req, res, next) {
  if (req.path === "/health") return next();
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Sign in to continue." });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY || !req.app.locals.supabase) {
    return res.status(503).json({ error: "The API authentication service is not configured." });
  }
  try {
    const verifier = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    const { data, error } = await verifier.auth.getUser(token);
    if (error || !data.user) return res.status(401).json({ error: "Your session has expired. Please sign in again." });
    req.user = data.user;
    req.supabase = req.app.locals.supabase;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { auth };
