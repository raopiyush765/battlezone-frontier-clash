import { describe, expect, it } from "vitest";

import {
  clearMapColliders,
  getFloorSlabHeight,
  registerHollowBuilding,
  resolvePlayerCollisions,
} from "@/game/map/mapCollision";
import { BRIDGES, MAP_LOCATIONS, WATER_Y } from "@/game/map/mapData";
import { getIslandHeight, getNearestLocation, getWalkableSurfaceHeight } from "@/game/map/mapTerrain";
import { FOREGROUND_ROCKS, LANDING_PAD_RADIUS, LANDING_PAD_TOP_Y } from "@/game/scene/world";

describe("Phase 2 island map maths & collisions", () => {
  it("defines all 8 required named locations above sea level", () => {
    expect(MAP_LOCATIONS).toHaveLength(8);
    for (const loc of MAP_LOCATIONS) {
      const h = getIslandHeight(loc.x, loc.z);
      expect(h).toBeGreaterThan(WATER_Y + 1);
      expect(getNearestLocation(loc.x, loc.z)?.id).toBe(loc.id);
    }
  });

  it("rises high at Sky Mountain and drops below water at the outer ocean", () => {
    const summit = getIslandHeight(5, -245);
    const ocean = getIslandHeight(450, 450);
    expect(summit).toBeGreaterThan(50);
    expect(ocean).toBeLessThan(WATER_Y);
  });

  it("elevates walkable bridge decks over the river channel", () => {
    for (const bridge of BRIDGES) {
      const walkable = getWalkableSurfaceHeight(bridge.x, bridge.z);
      expect(walkable).toBeGreaterThanOrEqual(bridge.deckY);
    }
  });

  it("blocks solid walls while letting the player walk through open doorways", () => {
    clearMapColliders();
    registerHollowBuilding(0, 5, 0, 10, 5, 10, 0.5, 3.4, "south");

    // Passing right through the center of the south doorway (x=0, z=5) stays unblocked
    const throughDoor = resolvePlayerCollisions(0, 5, 5, 0.6, 1.9);
    expect(Math.abs(throughDoor.z - 5)).toBeLessThan(0.05);

    // Walking into the solid north wall (x=0, z=-4.7) pushes the player out
    const hitWall = resolvePlayerCollisions(0, 5, -4.7, 0.6, 1.9);
    expect(hitWall.z).not.toBeCloseTo(-4.7, 2);

    // Interior floor slab provides a flat walkable height inside
    expect(getFloorSlabHeight(0, 0, 5.1)).toBeCloseTo(5.12, 2);
    clearMapColliders();
  });

  it("keeps starting-screen foundation rocks strictly below the landing pad deck", () => {
    for (const rock of FOREGROUND_ROCKS) {
      const horizDist = Math.hypot(rock.p[0], rock.p[2]);
      const maxHorizRadius = Math.max(rock.s[0], rock.s[2]);
      if (horizDist - maxHorizRadius < LANDING_PAD_RADIUS) {
        const rockTopY = rock.p[1] + rock.s[1];
        expect(rockTopY).toBeLessThan(LANDING_PAD_TOP_Y - 0.1);
      }
    }
  });
});
