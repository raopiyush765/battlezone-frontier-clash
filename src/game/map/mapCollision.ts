export type BoxCollider = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
};

export type FloorSlab = {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
};

const solidColliders: BoxCollider[] = [];
const floorSlabs: FloorSlab[] = [];

export function clearMapColliders() {
  solidColliders.length = 0;
  floorSlabs.length = 0;
}

/** Add an axis-aligned box collider (with optional Y-rotation around its center for rotated buildings). */
export function registerBoxCollider(
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
) {
  solidColliders.push({
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minY: cy - h * 0.5,
    maxY: cy + h * 0.5,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5,
  });
}

/**
 * Registers 4 perimeter walls with an open doorway on one side so the player can walk INSIDE the building.
 * doorSide: "south" (+Z), "north" (-Z), "east" (+X), "west" (-X), or "through-z" (open both N & S).
 */
export function registerHollowBuilding(
  cx: number,
  baseY: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  wallThick: number,
  doorWidth: number,
  doorSide: "south" | "north" | "east" | "west" | "through-z",
) {
  const midY = baseY + h * 0.5;
  const hw = w * 0.5;
  const hd = d * 0.5;

  // Floor slab inside so walking inside stays perfectly flat
  floorSlabs.push({
    minX: cx - hw,
    maxX: cx + hw,
    minZ: cz - hd,
    maxZ: cz + hd,
    topY: baseY + 0.12,
  });

  // West wall (-X)
  if (doorSide === "west") {
    const seg = Math.max(0.4, (d - doorWidth) * 0.5);
    registerBoxCollider(cx - hw + wallThick * 0.5, midY, cz - hd + seg * 0.5, wallThick, h, seg);
    registerBoxCollider(cx - hw + wallThick * 0.5, midY, cz + hd - seg * 0.5, wallThick, h, seg);
  } else {
    registerBoxCollider(cx - hw + wallThick * 0.5, midY, cz, wallThick, h, d);
  }

  // East wall (+X)
  if (doorSide === "east") {
    const seg = Math.max(0.4, (d - doorWidth) * 0.5);
    registerBoxCollider(cx + hw - wallThick * 0.5, midY, cz - hd + seg * 0.5, wallThick, h, seg);
    registerBoxCollider(cx + hw - wallThick * 0.5, midY, cz + hd - seg * 0.5, wallThick, h, seg);
  } else {
    registerBoxCollider(cx + hw - wallThick * 0.5, midY, cz, wallThick, h, d);
  }

  // North wall (-Z)
  if (doorSide === "north" || doorSide === "through-z") {
    const seg = Math.max(0.4, (w - doorWidth) * 0.5);
    registerBoxCollider(cx - hw + seg * 0.5, midY, cz - hd + wallThick * 0.5, seg, h, wallThick);
    registerBoxCollider(cx + hw - seg * 0.5, midY, cz - hd + wallThick * 0.5, seg, h, wallThick);
  } else {
    registerBoxCollider(cx, midY, cz - hd + wallThick * 0.5, w, h, wallThick);
  }

  // South wall (+Z)
  if (doorSide === "south" || doorSide === "through-z") {
    const seg = Math.max(0.4, (w - doorWidth) * 0.5);
    registerBoxCollider(cx - hw + seg * 0.5, midY, cz + hd - wallThick * 0.5, seg, h, wallThick);
    registerBoxCollider(cx + hw - seg * 0.5, midY, cz + hd - wallThick * 0.5, seg, h, wallThick);
  } else {
    registerBoxCollider(cx, midY, cz + hd - wallThick * 0.5, w, h, wallThick);
  }
}

export function registerFloorSlab(cx: number, cz: number, w: number, d: number, topY: number) {
  floorSlabs.push({
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5,
    topY,
  });
}

export function getFloorSlabHeight(x: number, z: number, playerY: number): number | null {
  let highest: number | null = null;
  for (const s of floorSlabs) {
    if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
      if (s.topY <= playerY + 1.2 && (highest === null || s.topY > highest)) {
        highest = s.topY;
      }
    }
  }
  return highest;
}

/** Smooth circle-vs-AABB collision solver: pushes player cleanly along walls without sticking. */
export function resolvePlayerCollisions(
  x: number,
  y: number,
  z: number,
  radius: number,
  playerHeight: number,
): { x: number; z: number } {
  let px = x;
  let pz = z;
  const pMinY = y + 0.25;
  const pMaxY = y + playerHeight;

  for (let pass = 0; pass < 2; pass++) {
    for (const box of solidColliders) {
      if (pMaxY <= box.minY || pMinY >= box.maxY) continue;
      const closestX = Math.max(box.minX, Math.min(px, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(pz, box.maxZ));
      const dx = px - closestX;
      const dz = pz - closestZ;
      const dist2 = dx * dx + dz * dz;
      if (dist2 >= radius * radius) continue;

      if (dist2 > 0.00001) {
        const dist = Math.sqrt(dist2);
        const push = radius - dist;
        px += (dx / dist) * push;
        pz += (dz / dist) * push;
      } else {
        // Center is inside box; push out along shortest axis
        const penLeft = px - box.minX;
        const penRight = box.maxX - px;
        const penBack = pz - box.minZ;
        const penFront = box.maxZ - pz;
        const m = Math.min(penLeft, penRight, penBack, penFront);
        if (m === penLeft) px = box.minX - radius;
        else if (m === penRight) px = box.maxX + radius;
        else if (m === penBack) pz = box.minZ - radius;
        else pz = box.maxZ + radius;
      }
    }
  }

  return { x: px, z: pz };
}

export function getColliderCount(): number {
  return solidColliders.length;
}

/**
 * Steps along the camera boom from shoulder pivot to desired camera position and stops
 * cleanly before intersecting any building collider or terrain surface.
 */
export function resolveCameraCollision(
  pivotX: number,
  pivotY: number,
  pivotZ: number,
  goalX: number,
  goalY: number,
  goalZ: number,
  getTerrainY: (x: number, z: number) => number,
): { x: number; y: number; z: number } {
  const dx = goalX - pivotX;
  const dy = goalY - pivotY;
  const dz = goalZ - pivotZ;
  const totalDist = Math.hypot(dx, dy, dz);
  if (totalDist < 0.2) {
    return { x: goalX, y: goalY, z: goalZ };
  }

  const steps = Math.max(8, Math.ceil(totalDist / 0.45));
  const pad = 0.42;
  let safeT = 1;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sx = pivotX + dx * t;
    const sy = pivotY + dy * t;
    const sz = pivotZ + dz * t;

    let hit = false;
    for (const box of solidColliders) {
      if (
        sx >= box.minX - pad &&
        sx <= box.maxX + pad &&
        sy >= box.minY - pad &&
        sy <= box.maxY + pad &&
        sz >= box.minZ - pad &&
        sz <= box.maxZ + pad
      ) {
        hit = true;
        break;
      }
    }

    if (hit) {
      safeT = Math.max(0.18, (i - 1) / steps);
      break;
    }
  }

  const outX = pivotX + dx * safeT;
  const outZ = pivotZ + dz * safeT;
  const minTerrainY = getTerrainY(outX, outZ) + 0.65;
  const outY = Math.max(minTerrainY, pivotY + dy * safeT);

  return { x: outX, y: outY, z: outZ };
}
