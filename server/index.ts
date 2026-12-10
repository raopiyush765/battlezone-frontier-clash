import cors from "cors";
import express from "express";
import http from "node:http";

import { attachMultiplayerEngine } from "./multiplayerEngine";

const PORT = Number(process.env["PORT"] ?? 3001);
const rawOrigins = (process.env["CORS_ORIGIN"] ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins: string[] | true = rawOrigins.length > 0 ? rawOrigins : true;

const app = express();
app.disable("x-powered-by");
app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST"],
  }),
);
app.use(express.json({ limit: "16kb" }));

const httpServer = http.createServer(app);
const engine = attachMultiplayerEngine(httpServer, allowedOrigins);

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "battlezone-multiplayer",
    ...engine.getStats(),
    uptimeSec: Math.round(process.uptime()),
  });
});

app.get("/api/rooms", (_req, res) => {
  res.json({ rooms: engine.getPublicRooms() });
});

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`[BATTLEZONE Multiplayer Server] Listening on port ${PORT}`);
});

const shutdown = () => {
  void engine.close().finally(() => {
    httpServer.close(() => {
      process.exit(0);
    });
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
