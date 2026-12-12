import { spawnAiMatchCombatants } from "./aiOpponents";
import { useMatch } from "./matchStore";
import { resetPlayerToDefault } from "../map/playerState";
import { useMissions } from "../progression/missionsStore";
import { useGame } from "../store";
import { initSoloVehicles, useVehicles } from "../vehicles/vehicleStore";
import { useInventory } from "../weapons/inventoryStore";

/** Initializes a solo/duo/squad island match with loot, AI combatants, safe zone, and vehicles. */
export function initSoloMatchSession() {
  resetPlayerToDefault();
  useInventory.getState().resetForSoloMatch();
  const mode = useGame.getState().mode;
  const { totalCombatants, teammates } = spawnAiMatchCombatants(mode);
  useMatch.getState().startSoloMatch(mode, totalCombatants, teammates);
  initSoloVehicles();
}

/** Handles the E interaction key: exit vehicle, enter nearby vehicle, or pick up nearby loot. */
export function handleInteractKey() {
  const veh = useVehicles.getState();
  if (veh.activeVehicleId) {
    veh.exitCurrentVehicle();
    return;
  }
  if (veh.nearbyVehicleId && veh.tryEnterVehicle(veh.nearbyVehicleId)) {
    return;
  }
  const inv = useInventory.getState();
  if (inv.nearbyLootId) {
    inv.pickupLoot(inv.nearbyLootId);
    useMissions.getState().recordMetric("itemsCollected", 1);
  }
}
