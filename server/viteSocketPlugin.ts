import http from "node:http";
import type { Plugin } from "vite";

import { attachMultiplayerEngine, type MultiplayerEngine } from "./multiplayerEngine";

/**
 * Attaches the real Socket.IO multiplayer engine to Vite's HTTP server on port 3000 during dev
 * so two browser tabs or connected preview users share live multiplayer on the same port.
 */
export function multiplayerSocketPlugin(): Plugin {
  let engine: MultiplayerEngine | null = null;
  return {
    name: "battlezone-multiplayer-socket",
    apply: "serve",
    configureServer(server) {
      if (server.httpServer instanceof http.Server && !engine) {
        engine = attachMultiplayerEngine(server.httpServer, true);
        server.httpServer.once("close", () => {
          void engine?.close();
          engine = null;
        });
      }
    },
  };
}
