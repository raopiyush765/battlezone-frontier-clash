import type { Socket } from "socket.io-client";

import { registerMultiplayerHitSender } from "../battle/AiOpponentsLayer";
import { clearAiCombatants } from "../battle/aiOpponents";
import { useMatch } from "../battle/matchStore";
import { useInventory } from "../weapons/inventoryStore";
import {
  applyServerVehiclesSnapshot,
  clearVehicles,
  registerVehicleMultiplayerHandlers,
  useVehicles,
} from "../vehicles/vehicleStore";
import { useMultiplayer } from "./multiplayerStore";
import type { ClientToServerEvents, ServerToClientEvents } from "./protocol";

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function bindBattleAndVehicleSocketEvents(
  client: GameSocket,
  getActiveSocket: () => GameSocket | null,
) {
  registerMultiplayerHitSender((targetId, headshot) => {
    getActiveSocket()?.emit("combat:hit", { targetId, headshot });
  });

  registerVehicleMultiplayerHandlers({
    isMultiplayer: () =>
      useMultiplayer.getState().inMultiplayerMatch && Boolean(getActiveSocket()?.connected),
    sendEnter: (vehicleId) => {
      getActiveSocket()?.emit("vehicle:enter", { vehicleId }, (ack) => {
        if (!ack) return;
        if (ack.ok) {
          useVehicles.getState().setActiveVehicleId(ack.data.vehicleId);
        } else {
          useInventory.getState().pushNotice(ack.error, "#f87171");
        }
      });
    },
    sendExit: (vehicleId) => {
      getActiveSocket()?.emit("vehicle:exit", { vehicleId });
    },
    sendState: (payload) => {
      getActiveSocket()?.emit("vehicle:state", payload);
    },
  });

  client.on("vehicles:snapshot", ({ vehicles }) => {
    applyServerVehiclesSnapshot(vehicles, useMultiplayer.getState().playerId);
  });

  client.on("zone:update", ({ safeZone, aliveCount, matchDurationSec }) => {
    useMatch.getState().syncServerSafeZone(safeZone, aliveCount, matchDurationSec);
  });

  client.on("combat:damage", (payload) => {
    const myId = useMultiplayer.getState().playerId;
    const match = useMatch.getState();
    if (payload.targetId === myId) {
      match.receiveDamageFeedback(
        payload.hpDamage,
        payload.armorDamage,
        payload.attackerX,
        payload.attackerZ,
      );
    } else if (payload.attackerId === myId) {
      match.triggerHitMarker(payload.hpDamage + payload.armorDamage, payload.eliminated);
    }
  });

  client.on("combat:eliminated", (payload) => {
    const match = useMatch.getState();
    match.pushKillFeed(payload.killerName, payload.victimName, payload.weapon, payload.isZone);
    match.setAliveCount(payload.aliveCount);
    if (payload.victimId === useMultiplayer.getState().playerId) {
      match.finishMatch(false, payload.placement);
    }
  });

  client.on("match:ended", ({ winnerId }) => {
    const myId = useMultiplayer.getState().playerId;
    if (winnerId !== null && winnerId === myId) {
      useMatch.getState().finishMatch(true, 1);
    }
  });
}

export function resetMultiplayerBattleState() {
  clearAiCombatants();
  clearVehicles();
}
