require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { createClient } = require("@supabase/supabase-js");
const { auth } = require("./middleware/auth");
const { api } = require("./routes");

const app = express();
const port = process.env.PORT || 4000;

if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
  app.locals.supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: (process.env.WEB_ORIGIN || "http://localhost:3000").split(",").map((origin) => origin.trim()),
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json({ limit: "1mb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 90, standardHeaders: "draft-7", legacyHeaders: false }));

app.get("/health", (_req, res) => res.json({ status: "ok", service: "careerpilot-api" }));
app.use("/api", auth, api);
app.use((err, _req, res, _next) => {
  if (err.name === "MulterError") {
    return res.status(err.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: "Resume must be a PDF no larger than 8 MB." });
  }
  const status = Number.isInteger(err.status) ? err.status : 500;
  if (status >= 500) console.error("API error:", err.message);
  return res.status(status).json({ error: status >= 500 ? "Something went wrong. Please try again." : err.message });
});

app.listen(port, () => console.log(`CareerPilot API listening on ${port}`));
