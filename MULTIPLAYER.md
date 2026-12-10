# BATTLEZONE: LAST SURVIVOR — Online Multiplayer Guide

## Architecture Overview
- **Authoritative Node.js + Socket.IO Engine (`server/multiplayerEngine.ts`)**: Assigns unique UUID player IDs, manages public and private rooms (up to 20 players per match), handles ready checks and match countdowns, assigns distinct island spawn points across all 8 locations, validates movement speed/bounds at 20 Hz, and runs the live Friend & Room Invitation system.
- **Standalone Production Server (`server/index.ts`)**: Express + Socket.IO server exposing `/api/health`, `/api/rooms`, and WebSocket/Socket.IO connections with configurable `CORS_ORIGIN`.
- **Dev Integration (`server/viteSocketPlugin.ts`)**: Automatically attaches Socket.IO to the Vite dev server on port 3000 so local multi-tab testing works immediately with `npm run dev`.
- **Client Networking (`src/game/multiplayer/`)**: Real `socket.io-client` connection with auto-reconnection, latency ping, 20 Hz kinematics streaming, smooth velocity-predicted interpolation, and 3D robot + nameplate rendering (`RemotePlayersLayer.tsx`).

---

## 1. Install Dependencies
```bash
npm install
```

## 2. Run Locally (Single Command)
Start the web app and live Socket.IO multiplayer backend together on port 3000:
```bash
npm run dev
```
Open two browser tabs at `http://localhost:3000`:
1. Click **START GAME** → **MULTIPLAYER** in both tabs.
2. Notice each tab gets its own callsign (you can edit it in the header and click **SAVE**).
3. In Tab 1, click **CREATE ROOM** (Public or Private) and copy the room code (e.g. `BZ4K9P`).
4. In Tab 2, paste the code into **JOIN ROOM** (or click **JOIN ROOM** under Public Rooms).
5. Click **READY** in both tabs (triggers automatic 5-second countdown) or click **START MATCH** as Host.
6. Both players spawn on the 3D island at different locations and see each other in 3D, on the minimap, and on the full map (`M`).

To run the standalone Node.js multiplayer server separately on port 3001:
```bash
npm run server
```
Then set `VITE_MULTIPLAYER_SERVER_URL=http://localhost:3001` in your `.env` file before running `npm run dev`.

---

## 3. Deploy the Multiplayer Server Online
Deploy `server/index.ts` to any Node.js hosting provider that supports WebSockets (such as **Render**, **Railway**, **Fly.io**, or **Google Cloud Run**):

1. Push this repository to GitHub and create a new **Web Service** on Render / Railway / Cloud Run.
2. Configure:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start` (runs `tsx server/index.ts`)
   - **Environment Variables**:
     - `PORT`: provided automatically by host (defaults to `3001`)
     - `CORS_ORIGIN`: your deployed frontend URL (comma-separated if multiple, e.g. `https://battlezone.example.com`)
3. Verify the server is live by visiting:
   ```text
   https://your-multiplayer-server.onrender.com/api/health
   ```
4. In your frontend hosting provider (Vercel, Netlify, Cloudflare, etc.), set:
   ```text
   VITE_MULTIPLAYER_SERVER_URL=https://your-multiplayer-server.onrender.com
   ```
   and redeploy the frontend.

---

## 4. Test Between Two Computers Over the Internet
1. Open the deployed frontend URL on **Computer A** and **Computer B** (different networks/locations).
2. On **Computer A**:
   - Click **START GAME** → **MULTIPLAYER**.
   - Set your callsign (e.g. `ALPHA_1`), create a **Private** or **Public** room, and note the Room Code.
   - Optionally add Computer B's callsign in the **Friends** panel and click **INVITE FRIENDS** → **INVITE**.
3. On **Computer B**:
   - Click **START GAME** → **MULTIPLAYER**, set a callsign (e.g. `BRAVO_2`).
   - Either accept the incoming room invitation toast, join via the Room Code, or pick the room from **Public Rooms**.
4. Both players click **READY** (or Host clicks **START MATCH**).
5. Both computers deploy onto Ember Isle simultaneously with live 3D movement, running/jumping sync, overhead nameplates, minimap dots, and clean disconnect removal if either player leaves.
