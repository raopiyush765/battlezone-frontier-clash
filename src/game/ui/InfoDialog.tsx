import { Check, Lock } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import { MAPS, SKINS, WEAPONS } from "../data";
import { useT } from "../i18n";
import { useGame } from "../store";
import { FriendsPanel } from "./FriendsPanel";

function Later({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3 border border-dashed border-border p-4 text-muted-foreground">
      <Lock className="size-5 shrink-0" />
      <p className="min-w-0 text-base">{text}</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
      <span>{label}</span>
      <span className="h-1.5 bg-muted">
        <span className="block h-full bg-primary" style={{ width: `${value}%` }} />
      </span>
    </div>
  );
}

function CharacterList() {
  const t = useT();
  const skinIndex = useGame((s) => s.skinIndex);
  const setSkinIndex = useGame((s) => s.setSkinIndex);
  return (
    <div className="grid grid-cols-2 gap-2">
      {SKINS.map((skin, i) => (
        <button
          key={skin.id}
          type="button"
          aria-pressed={i === skinIndex}
          onClick={() => setSkinIndex(i)}
          className={cn("hud-button p-3 text-left", i === skinIndex && "border-primary")}
        >
          <span className="flex items-center gap-2">
            <span className="size-4 shrink-0 border border-border" style={{ backgroundColor: skin.armor }} />
            <span className="font-display text-2xl leading-none tracking-wide">{skin.name}</span>
          </span>
          <span className="mt-1 block text-sm text-muted-foreground">{skin.role}</span>
          <span className="mt-2 block text-xs font-bold tracking-widest text-primary-glow uppercase">
            {i === skinIndex ? t("selected") : t("select")}
          </span>
        </button>
      ))}
    </div>
  );
}

function MapList() {
  const t = useT();
  const mapId = useGame((s) => s.mapId);
  const setMapId = useGame((s) => s.setMapId);
  return (
    <div className="grid gap-2">
      {MAPS.map((map) => (
        <button
          key={map.id}
          type="button"
          disabled={!map.available}
          aria-pressed={map.id === mapId}
          onClick={() => setMapId(map.id)}
          className={cn(
            "hud-button grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 text-left disabled:pointer-events-none disabled:opacity-55",
            map.id === mapId && "border-primary",
          )}
        >
          <span className="min-w-0">
            <span className="block font-display text-2xl leading-none tracking-wide">{map.name}</span>
            <span className="block text-sm text-muted-foreground">
              {map.available ? map.detail : t("locked")}
            </span>
          </span>
          {map.available ? (
            <Check className={cn("size-5 text-primary", map.id !== mapId && "opacity-0")} />
          ) : (
            <Lock className="size-5 text-muted-foreground" />
          )}
        </button>
      ))}
    </div>
  );
}

function WeaponList() {
  const t = useT();
  return (
    <div className="grid gap-2">
      {WEAPONS.map((w) => (
        <div key={w.name} className="grid gap-2 border border-border p-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-2xl leading-none tracking-wide">{w.name}</span>
            <span className="text-sm text-muted-foreground">{w.type}</span>
          </div>
          <Stat label={t("damage")} value={w.damage} />
          <Stat label={t("fireRate")} value={w.rate} />
        </div>
      ))}
    </div>
  );
}

export function InfoDialog() {
  const t = useT();
  const panel = useGame((s) => s.panel);
  const setPanel = useGame((s) => s.setPanel);
  return (
    <Dialog open={panel !== null} onOpenChange={(open) => !open && setPanel(null)}>
      <DialogContent className="max-w-md gap-5 border-border bg-card/90 backdrop-blur-md">
        <DialogHeader>
          <DialogTitle className="font-display text-4xl leading-none tracking-wide">
            {panel ? t(panel) : ""}
          </DialogTitle>
          <DialogDescription className="sr-only">{panel ? t(panel) : ""}</DialogDescription>
        </DialogHeader>
        {panel === "characters" ? <CharacterList /> : null}
        {panel === "maps" ? <MapList /> : null}
        {panel === "weapons" ? <WeaponList /> : null}
        {panel === "mail" ? <Later text={t("noMail")} /> : null}
        {panel === "friends" ? <FriendsPanel /> : null}
        {panel === "store" || panel === "inventory" ? (
          <button
            type="button"
            onClick={() => {
              setPanel(null);
              useGame.getState().setActiveModal("customize");
            }}
            className="play-button hud-cut w-full py-2.5 font-display text-2xl tracking-wider uppercase"
          >
            {t("customize")}
          </button>
        ) : null}
        {panel === "events" ? (
          <button
            type="button"
            onClick={() => {
              setPanel(null);
              useGame.getState().openMissionsTab("events");
            }}
            className="play-button hud-cut w-full py-2.5 font-display text-2xl tracking-wider uppercase"
          >
            {t("events")}
          </button>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
