import { Canvas, useFrame } from "@react-three/fiber";
import { Check, Coins, Gem, History, Lock, Palette, RotateCw, ShoppingBag, Sparkles, X } from "lucide-react";
import { useRef, useState } from "react";
import type * as THREE from "three";

import { cn } from "@/lib/utils";

import { useT } from "../i18n";
import {
  COLOR_SWATCHES,
  COSMETICS_CATALOG,
  RARITY_META,
  type CosmeticItem,
  type CosmeticLoadout,
  type CosmeticSlot,
} from "../progression/cosmeticsCatalog";
import { useProgression } from "../progression/progressionStore";
import { RobotModel } from "../scene/Hero";
import { useGame } from "../store";

type TabId = CosmeticSlot | "colors" | "history";

const SLOT_TABS: readonly { id: TabId; label: string }[] = [
  { id: "outfit", label: "Outfits" },
  { id: "headwear", label: "Headwear" },
  { id: "mask", label: "Masks" },
  { id: "gloves", label: "Gloves" },
  { id: "boots", label: "Boots" },
  { id: "backpack", label: "Backpacks" },
  { id: "colors", label: "Colors" },
  { id: "history", label: "History" },
];

function PreviewTurntable({
  loadout,
  skinIndex,
  yawOffset,
  autoRotate,
}: {
  loadout: CosmeticLoadout;
  skinIndex: number;
  yawOffset: number;
  autoRotate: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const spinRef = useRef(0);
  useFrame((_, delta) => {
    if (autoRotate) spinRef.current += Math.min(delta, 0.05) * 0.55;
    if (ref.current) ref.current.rotation.y = spinRef.current + yawOffset;
  });
  return (
    <group ref={ref} position={[0, -0.92, 0]}>
      <RobotModel skinIndex={skinIndex} equippedWeapon="vanguard-ar" cosmetics={loadout} />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]}>
        <circleGeometry args={[1.1, 24]} />
        <meshStandardMaterial color="#1f2530" roughness={0.75} metalness={0.35} />
      </mesh>
    </group>
  );
}

export function CustomizationModal() {
  const t = useT();
  const activeModal = useGame((s) => s.activeModal);
  const setActiveModal = useGame((s) => s.setActiveModal);
  const skinIndex = useGame((s) => s.skinIndex);

  const battleCoins = useProgression((s) => s.battleCoins);
  const battleGems = useProgression((s) => s.battleGems);
  const unlockedIds = useProgression((s) => s.unlockedIds);
  const loadout = useProgression((s) => s.loadout);
  const rewardHistory = useProgression((s) => s.rewardHistory);
  const equipCosmetic = useProgression((s) => s.equipCosmetic);
  const unequipSlot = useProgression((s) => s.unequipSlot);
  const setArmorTint = useProgression((s) => s.setArmorTint);
  const setAccentTint = useProgression((s) => s.setAccentTint);
  const purchaseCosmetic = useProgression((s) => s.purchaseCosmetic);

  const [tab, setTab] = useState<TabId>("outfit");
  const [filterOwned, setFilterOwned] = useState<"all" | "owned" | "locked">("all");
  const [previewItem, setPreviewItem] = useState<CosmeticItem | null>(null);
  const [confirmBuy, setConfirmBuy] = useState<CosmeticItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [dragYaw, setDragYaw] = useState(0);
  const dragStartRef = useRef<{ x: number; yaw: number } | null>(null);

  if (activeModal !== "customize") return null;

  const previewLoadout: CosmeticLoadout = previewItem
    ? { ...loadout, [previewItem.slot]: previewItem.id }
    : loadout;

  const itemsForTab =
    tab !== "colors" && tab !== "history"
      ? COSMETICS_CATALOG.filter((item) => {
          if (item.slot !== tab) return false;
          const owned = unlockedIds.includes(item.id);
          if (filterOwned === "owned") return owned;
          if (filterOwned === "locked") return !owned;
          return true;
        })
      : [];

  const handleBuyConfirm = () => {
    if (!confirmBuy) return;
    const res = purchaseCosmetic(confirmBuy.id);
    if (res.ok) {
      setFeedback(`Unlocked & equipped ${confirmBuy.name}!`);
      setPreviewItem(null);
    } else {
      setFeedback(res.error ?? "Unable to complete purchase.");
    }
    setConfirmBuy(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2 sm:p-5">
      <div className="relative flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden border border-border bg-card shadow-2xl">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-black/40 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="size-5 text-primary" />
            <h2 className="font-display text-3xl leading-none tracking-wider uppercase">
              {t("customize")} & ARMORY STORE
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 border border-amber-400/40 bg-amber-500/10 px-3 py-1 font-mono text-sm font-bold text-amber-300">
              <Coins className="size-4" />
              {battleCoins.toLocaleString("en-US")}
            </div>
            <div className="flex items-center gap-1.5 border border-sky-400/40 bg-sky-500/10 px-3 py-1 font-mono text-sm font-bold text-sky-300">
              <Gem className="size-4" />
              {battleGems.toLocaleString("en-US")}
            </div>
            <button
              type="button"
              onClick={() => {
                setPreviewItem(null);
                setActiveModal(null);
              }}
              aria-label={t("close")}
              className="hud-button p-2"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Main Split Layout */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)]">
          {/* Left 3D Rotating Character Preview */}
          <div className="relative flex flex-col border-b border-border bg-[#0b1018] lg:border-r lg:border-b-0">
            <div
              className="relative h-64 w-full cursor-grab active:cursor-grabbing lg:h-full"
              onPointerDown={(e) => {
                dragStartRef.current = { x: e.clientX, yaw: dragYaw };
                setAutoRotate(false);
              }}
              onPointerMove={(e) => {
                if (!dragStartRef.current) return;
                setDragYaw(dragStartRef.current.yaw + (e.clientX - dragStartRef.current.x) * 0.012);
              }}
              onPointerUp={() => {
                dragStartRef.current = null;
              }}
              onPointerLeave={() => {
                dragStartRef.current = null;
              }}
            >
              <Canvas camera={{ fov: 36, position: [0, 0.2, 4.1] }} dpr={[1, 1.5]}>
                <color attach="background" args={["#0b1018"]} />
                <hemisphereLight args={["#b4d2f0", "#222933", 1.1]} />
                <directionalLight position={[4, 6, 5]} intensity={2.4} color="#ffe3ba" />
                <directionalLight position={[-4, 3, -4]} intensity={1.1} color="#7cb2ff" />
                <PreviewTurntable
                  loadout={previewLoadout}
                  skinIndex={skinIndex}
                  yawOffset={dragYaw}
                  autoRotate={autoRotate}
                />
              </Canvas>
              <div className="pointer-events-none absolute top-3 left-3 bg-black/65 px-2.5 py-1 text-[10px] font-bold tracking-widest text-slate-300 uppercase">
                Drag to rotate 360°
              </div>
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className={cn(
                  "absolute top-3 right-3 flex items-center gap-1.5 border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase",
                  autoRotate
                    ? "border-primary bg-primary/20 text-primary-glow"
                    : "border-border bg-black/70 text-slate-300",
                )}
              >
                <RotateCw className="size-3" />
                Spin
              </button>
              {previewItem ? (
                <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between border border-primary/50 bg-black/80 px-3 py-2 text-xs">
                  <span className="font-bold text-primary-glow">Previewing: {previewItem.name}</span>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="text-[10px] font-bold text-slate-300 uppercase underline"
                  >
                    Clear
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          {/* Right Catalog & Controls */}
          <div className="flex min-h-0 flex-col">
            {/* Category Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-black/25 px-4 py-2.5">
              {SLOT_TABS.map((tb) => (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => {
                    setTab(tb.id);
                    setPreviewItem(null);
                  }}
                  className={cn(
                    "px-3 py-1.5 text-xs font-bold tracking-wider uppercase transition",
                    tab === tb.id
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-black/30 text-muted-foreground hover:text-white",
                  )}
                >
                  {tb.label}
                </button>
              ))}
            </div>

            {feedback ? (
              <div className="flex items-center justify-between border-b border-primary/40 bg-primary/15 px-4 py-2 text-xs font-bold text-primary-glow">
                <span>{feedback}</span>
                <button type="button" onClick={() => setFeedback(null)} className="text-white/70">
                  <X className="size-3.5" />
                </button>
              </div>
            ) : null}

            {/* Tab Content */}
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {tab === "colors" ? (
                <div className="grid gap-6">
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="flex items-center gap-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
                        <Palette className="size-4 text-primary" />
                        Primary Armor Finish
                      </h3>
                      {loadout.armorTint ? (
                        <button
                          type="button"
                          onClick={() => setArmorTint(null)}
                          className="text-[11px] font-bold text-primary uppercase underline"
                        >
                          Use Outfit Default
                        </button>
                      ) : null}
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => setArmorTint(sw.hex)}
                          className={cn(
                            "flex items-center gap-2.5 border p-2.5 text-left transition",
                            loadout.armorTint === sw.hex
                              ? "border-primary bg-primary/15"
                              : "border-border bg-black/30 hover:border-white/40",
                          )}
                        >
                          <span className="size-6 shrink-0 border border-white/20" style={{ backgroundColor: sw.hex }} />
                          <span className="truncate text-xs font-bold">{sw.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
                        Secondary Frame Accent
                      </h3>
                      {loadout.accentTint ? (
                        <button
                          type="button"
                          onClick={() => setAccentTint(null)}
                          className="text-[11px] font-bold text-primary uppercase underline"
                        >
                          Use Outfit Default
                        </button>
                      ) : null}
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => setAccentTint(sw.hex)}
                          className={cn(
                            "flex items-center gap-2.5 border p-2.5 text-left transition",
                            loadout.accentTint === sw.hex
                              ? "border-primary bg-primary/15"
                              : "border-border bg-black/30 hover:border-white/40",
                          )}
                        >
                          <span className="size-6 shrink-0 border border-white/20" style={{ backgroundColor: sw.hex }} />
                          <span className="truncate text-xs font-bold">{sw.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : tab === "history" ? (
                <div className="grid gap-2">
                  <div className="mb-1 flex items-center gap-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
                    <History className="size-4 text-primary" />
                    Currency & Unlock History (Demo In-Game Currency Only)
                  </div>
                  {rewardHistory.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-2 border border-border bg-black/30 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-foreground">{entry.source}</span>
                        {entry.itemName ? (
                          <span className="ml-2 text-primary-glow">· {entry.itemName}</span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-3 font-mono font-bold">
                        {entry.coins !== 0 ? (
                          <span className={entry.coins > 0 ? "text-amber-300" : "text-rose-300"}>
                            {entry.coins > 0 ? `+${entry.coins}` : entry.coins} COINS
                          </span>
                        ) : null}
                        {entry.gems !== 0 ? (
                          <span className={entry.gems > 0 ? "text-sky-300" : "text-rose-300"}>
                            {entry.gems > 0 ? `+${entry.gems}` : entry.gems} GEMS
                          </span>
                        ) : null}
                        {entry.xp > 0 ? <span className="text-emerald-300">+{entry.xp} XP</span> : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {/* Filter bar */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {(["all", "owned", "locked"] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setFilterOwned(f)}
                          className={cn(
                            "px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase",
                            filterOwned === f
                              ? "bg-white/15 text-white"
                              : "text-muted-foreground hover:text-white",
                          )}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                    {loadout[tab] ? (
                      <button
                        type="button"
                        onClick={() => unequipSlot(tab)}
                        className="border border-border px-2.5 py-1 text-[11px] font-bold tracking-wider text-muted-foreground uppercase hover:border-rose-400 hover:text-rose-300"
                      >
                        {t("unequip")} {tab}
                      </button>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {itemsForTab.map((item) => {
                      const owned = unlockedIds.includes(item.id);
                      const isEquipped = loadout[item.slot] === item.id;
                      const rarity = RARITY_META[item.rarity];

                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "flex flex-col justify-between gap-3 border bg-black/35 p-3.5",
                            rarity.border,
                            isEquipped && "ring-1 ring-primary",
                          )}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className="size-5 shrink-0 border border-white/25"
                                  style={{ backgroundColor: item.primaryColor }}
                                />
                                <span className="font-display text-2xl leading-none tracking-wide">
                                  {item.name}
                                </span>
                              </div>
                              <span className={cn("px-1.5 py-0.5 text-[10px] font-bold uppercase", rarity.badge)}>
                                {rarity.label}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs text-muted-foreground">{item.description}</p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(item)}
                              className="border border-border px-2.5 py-1 text-[11px] font-bold tracking-wider text-slate-200 uppercase hover:border-primary"
                            >
                              {t("preview")}
                            </button>

                            {owned ? (
                              isEquipped ? (
                                <span className="flex items-center gap-1 text-xs font-bold text-emerald-300 uppercase">
                                  <Check className="size-3.5" />
                                  {t("equipped")}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    equipCosmetic(item.id);
                                    setPreviewItem(null);
                                  }}
                                  className="bg-primary px-3 py-1 text-xs font-bold tracking-wider text-primary-foreground uppercase"
                                >
                                  {t("equip")}
                                </button>
                              )
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmBuy(item)}
                                className="flex items-center gap-1.5 bg-amber-500 px-3 py-1 text-xs font-black tracking-wider text-black uppercase hover:brightness-110"
                              >
                                <Lock className="size-3" />
                                {item.priceGems > 0 ? `${item.priceGems} GEMS` : `${item.priceCoins} COINS`}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Purchase Confirmation Modal */}
        {confirmBuy ? (
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm border border-primary/60 bg-card p-5 shadow-2xl">
              <div className="flex items-center gap-2 text-primary">
                <ShoppingBag className="size-5" />
                <h3 className="font-display text-2xl tracking-wider uppercase">Confirm Unlock</h3>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Unlock <strong className="text-foreground">{confirmBuy.name}</strong> using demo in-game currency for{" "}
                <strong className="text-amber-300">
                  {confirmBuy.priceGems > 0
                    ? `${confirmBuy.priceGems} Battle Gems`
                    : `${confirmBuy.priceCoins} Battle Coins`}
                </strong>
                ?
              </p>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmBuy(null)}
                  className="hud-button flex-1 py-2 text-xs font-bold uppercase"
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  onClick={handleBuyConfirm}
                  className="flex-1 bg-primary py-2 text-xs font-black text-primary-foreground uppercase"
                >
                  {t("buy")}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
