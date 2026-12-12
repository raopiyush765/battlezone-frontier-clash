import { describe, expect, it } from "vitest";

import { validateMovementDelta } from "../../server/antiCheat";
import { computeSpatialAudio } from "../game/audio";
import { sampleReplayFrame, type MatchReplayRecord } from "../game/battle/replaySystem";
import {
  advanceEnvironmentCycle,
  getDayPeriod,
  sampleEnvironmentLighting,
  WEATHER_CONDITIONS,
} from "../game/environment/weatherState";
import {
  COSMETICS_CATALOG,
  MAX_PLAYER_LEVEL,
  levelFromXp,
} from "../game/progression/cosmeticsCatalog";
import {
  ACHIEVEMENTS,
  BATTLE_PASS_MAX_LEVEL,
  BATTLE_PASS_TRACK,
  DAILY_MISSIONS,
  WEEKLY_MISSIONS,
  getUtcDayKey,
  getUtcWeekKey,
} from "../game/progression/missionsData";

describe("Phase 12: 3D Spatial Audio math", () => {
  it("attenuates gain smoothly with distance and pans left/right relative to listener yaw", () => {
    const close = computeSpatialAudio(5, 0, 0, 0, 0, 100);
    const far = computeSpatialAudio(80, 0, 0, 0, 0, 100);
    const silent = computeSpatialAudio(150, 0, 0, 0, 0, 100);

    expect(close.gain).toBeGreaterThan(far.gain);
    expect(far.gain).toBeGreaterThan(0);
    expect(silent.gain).toBe(0);
    expect(close.pan).toBeGreaterThan(0.5);
    expect(computeSpatialAudio(-5, 0, 0, 0, 0, 100).pan).toBeLessThan(-0.5);
  });
});

describe("Phase 14: Cosmetics & Player Level Progression", () => {
  it("provides cosmetics across all 6 slots and caps levels at MAX_PLAYER_LEVEL", () => {
    const slots = new Set(COSMETICS_CATALOG.map((item) => item.slot));
    expect(slots.has("outfit")).toBe(true);
    expect(slots.has("headwear")).toBe(true);
    expect(slots.has("mask")).toBe(true);
    expect(slots.has("gloves")).toBe(true);
    expect(slots.has("boots")).toBe(true);
    expect(slots.has("backpack")).toBe(true);

    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(1500)).toBeGreaterThanOrEqual(2);
    expect(levelFromXp(5_000_000)).toBe(MAX_PLAYER_LEVEL);
  });
});

describe("Phase 16: Missions, Achievements & 30-Tier Battle Pass", () => {
  it("defines 6 daily missions, 5 weekly missions, achievements, 30 battle pass tiers, and UTC keys", () => {
    expect(DAILY_MISSIONS.length).toBeGreaterThanOrEqual(6);
    expect(WEEKLY_MISSIONS.length).toBeGreaterThanOrEqual(5);
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(6);
    expect(BATTLE_PASS_TRACK.length).toBe(BATTLE_PASS_MAX_LEVEL);
    expect(BATTLE_PASS_MAX_LEVEL).toBe(30);

    const dayKey = getUtcDayKey(Date.UTC(2026, 11, 12, 10, 0, 0));
    const weekKey = getUtcWeekKey(Date.UTC(2026, 11, 12, 10, 0, 0));
    expect(dayKey).toBe("2026-12-12");
    expect(weekKey).toMatch(/^2026-W\d{2}$/);
  });
});

describe("Phase 18: Server Anti-Cheat Movement Validation", () => {
  it("permits normal sprinting, driving, and short lag bursts while rejecting impossible teleports", () => {
    const sprint = validateMovementDelta({ x: 0, y: 0, z: 0 }, { x: 9, y: 0, z: 0 }, 0.5, false);
    expect(sprint.ok).toBe(true);

    const driving = validateMovementDelta({ x: 0, y: 0, z: 0 }, { x: 20, y: 0, z: 0 }, 0.5, true);
    expect(driving.ok).toBe(true);

    const teleport = validateMovementDelta({ x: 0, y: 0, z: 0 }, { x: 140, y: 0, z: 0 }, 0.2, false);
    expect(teleport.ok).toBe(false);
    expect(teleport.reason).toBe("teleport_anomaly");

    const speedHack = validateMovementDelta({ x: 0, y: 0, z: 0 }, { x: 35, y: 0, z: 0 }, 0.8, false);
    expect(speedHack.ok).toBe(false);
    expect(speedHack.reason).toBe("speed_anomaly");
  });
});

describe("Phase 19: Match Replay Timeline Sampler", () => {
  it("selects the closest frame along the timeline safely", () => {
    const record: MatchReplayRecord = {
      id: "m-test",
      mode: "solo",
      startedAt: 1000,
      endedAt: 61000,
      durationSec: 60,
      won: true,
      placement: 1,
      totalCombatants: 12,
      eliminations: 3,
      damageDealt: 420,
      distanceMeters: 640,
      xpEarned: 350,
      coinsEarned: 250,
      eliminationsLog: [],
      frames: [
        { t: 0, zoneX: 0, zoneZ: 0, zoneRadius: 300, actors: [], vehicles: [] },
        { t: 30, zoneX: 10, zoneZ: 10, zoneRadius: 150, actors: [], vehicles: [] },
        { t: 60, zoneX: 15, zoneZ: 15, zoneRadius: 40, actors: [], vehicles: [] },
      ],
    };
    expect(sampleReplayFrame(record, 0)?.zoneRadius).toBe(300);
    expect(sampleReplayFrame(record, 32)?.zoneRadius).toBe(150);
    expect(sampleReplayFrame(record, 99)?.zoneRadius).toBe(40);
  });
});

describe("Phase 20: Dynamic Weather & Day/Night Cycle", () => {
  it("covers all 6 weather types, 5 day periods, and smooth environment lighting transitions", () => {
    expect(WEATHER_CONDITIONS).toEqual([
      "sunny",
      "cloudy",
      "rain",
      "heavy-rain",
      "fog",
      "thunderstorm",
    ]);
    expect(getDayPeriod(6.2)).toBe("sunrise");
    expect(getDayPeriod(10)).toBe("morning");
    expect(getDayPeriod(15)).toBe("afternoon");
    expect(getDayPeriod(18.5)).toBe("sunset");
    expect(getDayPeriod(23)).toBe("night");

    const env = {
      weather: "sunny" as const,
      nextWeather: "sunny" as const,
      weatherBlend: 0,
      timeOfDay: 10.5,
    };
    const advanced = advanceEnvironmentCycle(env, 120, 65);
    expect(advanced.timeOfDay).not.toBe(env.timeOfDay);

    const noonSun = sampleEnvironmentLighting(12, "sunny", "sunny", 0);
    const nightStorm = sampleEnvironmentLighting(23, "thunderstorm", "thunderstorm", 0);

    expect(noonSun.nightFactor).toBeLessThan(0.2);
    expect(nightStorm.nightFactor).toBeGreaterThan(0.7);
    expect(nightStorm.rainIntensity).toBeGreaterThan(0.8);
    expect(nightStorm.wetness).toBeGreaterThan(0.5);
    expect(noonSun.sunIntensity).toBeGreaterThan(nightStorm.sunIntensity);
  });
});
