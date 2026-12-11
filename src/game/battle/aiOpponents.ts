import type { GameMode } from "../data";
import { computeLocomotionState, type LocomotionState } from "../map/characterAnim";
import { resolvePlayerCollisions } from "../map/mapCollision";
import { MAP_LOCATIONS, WATER_Y, WORLD_RADIUS } from "../map/mapData";
import { getWalkableSurfaceHeight } from "../map/mapTerrain";
import { playerRuntime } from "../map/playerState";
import { WEAPON_CATALOG, type WeaponId } from "../weapons/weaponData";
import { isOutsideSafeZone, type SafeZoneState } from "./safeZone";

export type AiCombatant = {
  id: string;
  name: string;
  team: "ally" | "enemy";
  skinIndex: number;
  weaponId: WeaponId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  health: number;
  armor: number;
  alive: boolean;
  locomotion: LocomotionState;
  firingTimer: number;
  fireCooldown: number;
  zoneDmgAccum: number;
  patrolX: number;
  patrolZ: number;
  retargetTimer: number;
};

const AI_NAMES = [
  "KESTREL_7",
  "IRONCLAD",
  "VALKYRIE",
  "DRIFTER",
  "NOVA_9",
  "COBALT",
  "PHANTOM",
  "APEX_BOT",
  "SCORCH",
  "SENTINEL",
  "STRIKER",
  "VOLT_X",
  "SPECTER",
  "TITAN_4",
  "RECON_8",
  "BLITZ",
];

const AI_WEAPONS: readonly WeaponId[] = [
  "vanguard-ar",
  "viper-smg",
  "breacher-sg",
  "pulse-pistol",
  "longshot-sr",
];

const combatants = new Map<string, AiCombatant>();
const listeners = new Set<(ids: string[]) => void>();

function notifyIds() {
  const ids = Array.from(combatants.values())
    .filter((c) => c.alive)
    .map((c) => c.id);
  for (const fn of listeners) fn(ids);
}

export function subscribeAiCombatantIds(fn: (ids: string[]) => void): () => void {
  listeners.add(fn);
  fn(
    Array.from(combatants.values())
      .filter((c) => c.alive)
      .map((c) => c.id),
  );
  return () => {
    listeners.delete(fn);
  };
}

export function getAiCombatant(id: string): AiCombatant | undefined {
  return combatants.get(id);
}

export function getAiCombatantsIterable(): IterableIterator<AiCombatant> {
  return combatants.values();
}

export function clearAiCombatants() {
  combatants.clear();
  notifyIds();
}

export function spawnAiMatchCombatants(mode: GameMode): {
  totalCombatants: number;
  teammates: { id: string; name: string; health: number; armor: number; alive: boolean }[];
} {
  combatants.clear();
  const allyCount = mode === "squad" ? 3 : mode === "duo" ? 1 : 0;
  const enemyCount = 12;
  const teammates: { id: string; name: string; health: number; armor: number; alive: boolean }[] = [];

  // Spawn squad/duo allies near player's starter position
  for (let i = 0; i < allyCount; i++) {
    const angle = (i / Math.max(1, allyCount)) * Math.PI * 2 + 0.6;
    const x = playerRuntime.x + Math.cos(angle) * 7;
    const z = playerRuntime.z + Math.sin(angle) * 7;
    const y = Math.max(WATER_Y + 0.2, getWalkableSurfaceHeight(x, z));
    const id = `ally-${i + 1}`;
    const name = `SQUAD_${i + 2}`;
    const bot: AiCombatant = {
      id,
      name,
      team: "ally",
      skinIndex: (i + 1) % 4,
      weaponId: i === 0 ? "vanguard-ar" : "viper-smg",
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      yaw: 0,
      health: 100,
      armor: 50,
      alive: true,
      locomotion: "idle",
      firingTimer: 0,
      fireCooldown: 1.5,
      zoneDmgAccum: 0,
      patrolX: x,
      patrolZ: z,
      retargetTimer: 1,
    };
    combatants.set(id, bot);
    teammates.push({ id, name, health: 100, armor: 50, alive: true });
  }

  // Spawn enemies across all 8 named locations (plus 2 near Sunset City perimeter for immediate action!)
  for (let i = 0; i < enemyCount; i++) {
    let sx = 0;
    let sz = 0;
    if (i < 2) {
      // Two scouts within 38–55m of Sunset City spawn so players can engage quickly
      sx = playerRuntime.x + (i === 0 ? 34 : -26);
      sz = playerRuntime.z + (i === 0 ? -24 : -38);
    } else {
      const loc = MAP_LOCATIONS[(i - 2) % MAP_LOCATIONS.length];
      const angle = i * 1.9;
      sx = (loc?.x ?? 0) + Math.cos(angle) * 28;
      sz = (loc?.z ?? 0) + Math.sin(angle) * 28;
    }
    const y = Math.max(WATER_Y + 0.2, getWalkableSurfaceHeight(sx, sz));
    const id = `ai-${i + 1}`;
    const bot: AiCombatant = {
      id,
      name: AI_NAMES[i % AI_NAMES.length] ?? `BOT_${i + 1}`,
      team: "enemy",
      skinIndex: i % 4,
      weaponId: AI_WEAPONS[i % AI_WEAPONS.length] ?? "vanguard-ar",
      x: sx,
      y,
      z: sz,
      vx: 0,
      vz: 0,
      yaw: (i * 1.3) % (Math.PI * 2),
      health: 100,
      armor: i % 3 === 0 ? 75 : 40,
      alive: true,
      locomotion: "idle",
      firingTimer: 0,
      fireCooldown: 1.2 + (i % 4) * 0.35,
      zoneDmgAccum: 0,
      patrolX: sx,
      patrolZ: sz,
      retargetTimer: 1 + (i % 5),
    };
    combatants.set(id, bot);
  }

  notifyIds();
  return { totalCombatants: 1 + allyCount + enemyCount, teammates };
}

export function damageAiCombatant(
  botId: string,
  rawDamage: number,
  ignoreArmor = false,
): { hit: boolean; actualDamage: number; eliminated: boolean; name: string } {
  const bot = combatants.get(botId);
  if (!bot || !bot.alive) return { hit: false, actualDamage: 0, eliminated: false, name: "" };

  let hpDmg = rawDamage;
  if (!ignoreArmor && bot.armor > 0) {
    const absorbed = Math.min(bot.armor, Math.round(rawDamage * 0.4));
    bot.armor = Math.max(0, bot.armor - absorbed);
    hpDmg = Math.max(1, Math.round(rawDamage - absorbed));
  }
  bot.health = Math.max(0, Math.round(bot.health - hpDmg));
  if (bot.health <= 0) {
    bot.alive = false;
    notifyIds();
    return { hit: true, actualDamage: hpDmg, eliminated: true, name: bot.name };
  }
  return { hit: true, actualDamage: hpDmg, eliminated: false, name: bot.name };
}

export function countAliveCombatants(playerAlive: boolean): { aliveTotal: number; aliveEnemies: number } {
  let aliveEnemies = 0;
  let aliveAllies = 0;
  for (const bot of combatants.values()) {
    if (!bot.alive) continue;
    if (bot.team === "enemy") aliveEnemies += 1;
    else aliveAllies += 1;
  }
  return {
    aliveTotal: (playerAlive ? 1 : 0) + aliveAllies + aliveEnemies,
    aliveEnemies,
  };
}

/** Ray-cylinder hit check from player camera view against alive enemy AI bots. */
export function findHitAiTarget(
  originX: number,
  originY: number,
  originZ: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  maxRange: number,
): { bot: AiCombatant; dist: number; headshot: boolean } | null {
  let best: { bot: AiCombatant; dist: number; headshot: boolean } | null = null;
  for (const bot of combatants.values()) {
    if (!bot.alive || bot.team !== "enemy") continue;
    const tx = bot.x - originX;
    const ty = bot.y + 1.15 - originY;
    const tz = bot.z - originZ;
    const proj = tx * dirX + ty * dirY + tz * dirZ;
    if (proj <= 0.5 || proj > maxRange) continue;
    const px = originX + dirX * proj;
    const py = originY + dirY * proj;
    const pz = originZ + dirZ * proj;
    const horizErr = Math.hypot(px - bot.x, pz - bot.z);
    const vertErr = py - (bot.y + 1.1);
    const hitRadius = 1.15 + proj * 0.012;
    if (horizErr <= hitRadius && vertErr >= -1.2 && vertErr <= 1.25) {
      if (!best || proj < best.dist) {
        best = { bot, dist: proj, headshot: vertErr > 0.45 };
      }
    }
  }
  return best;
}

export function stepAiCombatants(
  dt: number,
  safeZone: SafeZoneState,
  playerAlive: boolean,
  callbacks: {
    onPlayerDamaged: (damage: number, attackerName: string, weaponName: string, ax: number, az: number) => void;
    onBotEliminated: (killer: string, victim: string, weapon: string, isZone: boolean) => void;
    onShotSound: (category: "assault" | "smg" | "shotgun" | "sniper" | "pistol", distToPlayer: number) => void;
  },
) {
  let anyDied = false;
  for (const bot of combatants.values()) {
    if (!bot.alive) continue;
    bot.firingTimer = Math.max(0, bot.firingTimer - dt);
    bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
    bot.retargetTimer -= dt;

    // Safe Zone storm damage on AI bots
    if (isOutsideSafeZone(bot.x, bot.z, safeZone)) {
      bot.zoneDmgAccum += safeZone.damagePerSec * dt;
      if (bot.zoneDmgAccum >= 1) {
        const dmg = Math.floor(bot.zoneDmgAccum);
        bot.zoneDmgAccum -= dmg;
        const res = damageAiCombatant(bot.id, dmg, true);
        if (res.eliminated) {
          anyDied = true;
          callbacks.onBotEliminated("SAFE ZONE", bot.name, "ENERGY STORM", true);
          continue;
        }
      }
    } else {
      bot.zoneDmgAccum = 0;
    }

    // Choose movement target: prioritize staying inside next safe zone
    const outsideNext = Math.hypot(bot.x - safeZone.nextX, bot.z - safeZone.nextZ) > Math.max(12, safeZone.nextRadius * 0.86);
    if (outsideNext) {
      bot.patrolX = safeZone.nextX;
      bot.patrolZ = safeZone.nextZ;
    } else if (bot.team === "ally" && playerAlive) {
      // Allies stay within 10-16m of player
      const dPlayer = Math.hypot(playerRuntime.x - bot.x, playerRuntime.z - bot.z);
      if (dPlayer > 14) {
        bot.patrolX = playerRuntime.x + 5;
        bot.patrolZ = playerRuntime.z + 5;
      }
    } else if (bot.retargetTimer <= 0) {
      bot.retargetTimer = 4 + Math.random() * 4;
      const angle = Math.random() * Math.PI * 2;
      const r = Math.min(safeZone.nextRadius * 0.72, 65);
      bot.patrolX = safeZone.nextX + Math.cos(angle) * r;
      bot.patrolZ = safeZone.nextZ + Math.sin(angle) * r;
    }

    // Find closest hostile target within 52m
    let targetX: number | null = null;
    let targetZ: number | null = null;
    let targetDist = 54;
    let targetIsPlayer = false;
    let targetBot: AiCombatant | null = null;

    if (bot.team === "enemy" && playerAlive) {
      const dp = Math.hypot(playerRuntime.x - bot.x, playerRuntime.z - bot.z);
      if (dp < targetDist) {
        targetDist = dp;
        targetX = playerRuntime.x;
        targetZ = playerRuntime.z;
        targetIsPlayer = true;
      }
    }

    for (const other of combatants.values()) {
      if (!other.alive || other.id === bot.id || other.team === bot.team) continue;
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (d < targetDist) {
        targetDist = d;
        targetX = other.x;
        targetZ = other.z;
        targetIsPlayer = false;
        targetBot = other;
      }
    }

    // Move toward patrol point or strafe during combat
    const goalX = targetX !== null && targetDist > 18 ? targetX : bot.patrolX;
    const goalZ = targetZ !== null && targetDist > 18 ? targetZ : bot.patrolZ;
    const dx = goalX - bot.x;
    const dz = goalZ - bot.z;
    const goalDist = Math.hypot(dx, dz);

    let speed = 0;
    if (goalDist > 3.5) {
      speed = outsideNext ? 11.2 : 7.4;
      bot.vx = (dx / goalDist) * speed;
      bot.vz = (dz / goalDist) * speed;
      let nx = bot.x + bot.vx * dt;
      let nz = bot.z + bot.vz * dt;
      const r = Math.hypot(nx, nz);
      if (r > WORLD_RADIUS - 18) {
        const s = (WORLD_RADIUS - 18) / r;
        nx *= s;
        nz *= s;
      }
      const nextH = getWalkableSurfaceHeight(nx, nz);
      if (nextH > WATER_Y - 0.8) {
        const res = resolvePlayerCollisions(nx, bot.y, nz, 0.65, 1.9);
        bot.x = res.x;
        bot.z = res.z;
        bot.y = Math.max(WATER_Y - 0.5, getWalkableSurfaceHeight(bot.x, bot.z));
      }
    } else {
      bot.vx = 0;
      bot.vz = 0;
    }

    if (targetX !== null && targetZ !== null) {
      bot.yaw = Math.atan2(targetX - bot.x, targetZ - bot.z);
      if (bot.fireCooldown <= 0 && targetDist < 48) {
        const spec = WEAPON_CATALOG[bot.weaponId];
        bot.firingTimer = 0.14;
        bot.fireCooldown = Math.max(0.75, spec.fireIntervalSec * 6.5) + Math.random() * 0.45;
        const distToPlayer = Math.hypot(bot.x - playerRuntime.x, bot.z - playerRuntime.z);
        callbacks.onShotSound(spec.category, distToPlayer);

        const hitChance = Math.max(0.18, 0.58 - targetDist * 0.007);
        if (Math.random() < hitChance) {
          const shotDmg = Math.max(8, Math.round(spec.damage * 0.42));
          if (targetIsPlayer) {
            callbacks.onPlayerDamaged(shotDmg, bot.name, spec.shortName, bot.x, bot.z);
          } else if (targetBot) {
            const res = damageAiCombatant(targetBot.id, shotDmg, false);
            if (res.eliminated) {
              anyDied = true;
              callbacks.onBotEliminated(bot.name, targetBot.name, spec.shortName, false);
            }
          }
        }
      }
    } else if (speed > 0.3) {
      bot.yaw = Math.atan2(bot.vx, bot.vz);
    }

    bot.locomotion = computeLocomotionState(speed, true, 0, outsideNext, 0);
  }

  if (anyDied) notifyIds();
}
