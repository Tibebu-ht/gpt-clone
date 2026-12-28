import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import db from "./db/db.config.js";
import { runMigrations } from "./db/migrate.js";
import mainRouter from "./src/api/main.routes.js";
import { errorHandler } from "./src/middleware/error-handler.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set("trust proxy", 1);

app.use(express.json());
app.use(cookieParser());

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin/non-browser requests (no Origin header)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
  }),
);

// Health check endpoint for Render
app.get("/health", (req, res) => {
  res.status(200).json({ success: true, status: "ok" });
});

app.use("/api", mainRouter);

// Serve built React frontend when present (supports single Web Service deploys)
const frontendDistDir = path.resolve(__dirname, "../frontend/dist");
const frontendIndexPath = path.join(frontendDistDir, "index.html");

if (fs.existsSync(frontendIndexPath)) {
  app.use(express.static(frontendDistDir));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api")) {
      return next();
    }
    return res.sendFile(frontendIndexPath);
  });
} else {
  app.get("/", (req, res) => {
    res.status(200).json({
      success: true,
      message: "GPT Clone API is running",
      health: "/health",
      providers: "/api/auth/providers",
    });
  });
}

app.use(errorHandler);

async function runServer() {
  try {
    const connection = await db.getConnection();
    connection.release();
    console.log("Connected to the database successfully!");

    await runMigrations();

    app.listen(PORT, HOST, (error) => {
      if (error) {
        throw error;
      }
      console.log(`Server is running on http://${HOST}:${PORT}`);
    });
  } catch (error) {
    console.error("Error starting server:", error.message);
    process.exit(1);
  }
}

runServer();
