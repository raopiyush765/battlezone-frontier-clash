import { RotateCcw, Sliders, Volume2, VolumeX, Monitor, Gamepad2 } from "lucide-react";
import { useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { QUALITIES, type DetailLevel } from "../data";
import { LANGUAGES, useT } from "../i18n";
import { useGame } from "../store";
import { useFullscreen } from "./controls";

const DETAIL_LEVELS: readonly DetailLevel[] = ["low", "medium", "high"];

function Row({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between text-xs font-semibold tracking-wider uppercase">
        <span className="text-muted-foreground">{label}</span>
        {value ? <span className="font-mono text-primary-glow">{value}</span> : null}
      </div>
      {children}
    </div>
  );
}

function ToggleRow({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <label htmlFor={id} className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        {label}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

export function SettingsDialog() {
  const t = useT();
  const s = useGame();
  const fullscreen = useFullscreen();
  const [tab, setTab] = useState<"audio" | "graphics" | "controls">("graphics");

  return (
    <Dialog open={s.settingsOpen} onOpenChange={s.setSettingsOpen}>
      <DialogContent className="max-h-[88vh] max-w-lg gap-5 overflow-y-auto border-border bg-card/95">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-4xl leading-none tracking-wide">
            <Sliders className="size-6 text-primary" />
            {t("settings")}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("settings")}</DialogDescription>
        </DialogHeader>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1.5 border border-border bg-black/30 p-1">
          <button
            type="button"
            onClick={() => setTab("graphics")}
            className={cn(
              "flex items-center justify-center gap-1.5 py-2 text-xs font-bold tracking-wider uppercase transition",
              tab === "graphics" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-white",
            )}
          >
            <Monitor className="size-3.5" />
            {t("graphicsTab")}
          </button>
          <button
            type="button"
            onClick={() => setTab("audio")}
            className={cn(
              "flex items-center justify-center gap-1.5 py-2 text-xs font-bold tracking-wider uppercase transition",
              tab === "audio" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-white",
            )}
          >
            <Volume2 className="size-3.5" />
            {t("audioTab")}
          </button>
          <button
            type="button"
            onClick={() => setTab("controls")}
            className={cn(
              "flex items-center justify-center gap-1.5 py-2 text-xs font-bold tracking-wider uppercase transition",
              tab === "controls" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-white",
            )}
          >
            <Gamepad2 className="size-3.5" />
            {t("controlsTab")}
          </button>
        </div>

        {tab === "graphics" ? (
          <div className="grid gap-4">
            <Row label={t("graphics")}>
              <div className="grid grid-cols-4 gap-1.5">
                {QUALITIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={s.quality === q}
                    onClick={() => s.setQuality(q)}
                    className={cn(
                      "hud-button py-2 text-xs font-bold tracking-wider uppercase",
                      s.quality === q && "border-primary bg-primary text-primary-foreground",
                    )}
                  >
                    {t(q)}
                  </button>
                ))}
              </div>
            </Row>

            <Row label={t("resolutionScale")} value={`${s.resolutionScale}%`}>
              <Slider
                aria-label={t("resolutionScale")}
                min={50}
                max={100}
                step={5}
                value={[s.resolutionScale]}
                onValueChange={(v) => s.setResolutionScale(v[0] ?? 100)}
              />
            </Row>

            <ToggleRow
              id="shadows-switch"
              label={t("shadows")}
              checked={s.shadowsEnabled}
              onCheckedChange={s.setShadowsEnabled}
            />
            <ToggleRow
              id="weather-switch"
              label={t("weatherEffects")}
              checked={s.weatherEffects}
              onCheckedChange={s.setWeatherEffects}
            />
            <ToggleRow
              id="fps-switch"
              label={t("showFps")}
              checked={s.showFps}
              onCheckedChange={s.setShowFps}
            />

            <Row label={t("reflectionQuality")}>
              <div className="grid grid-cols-3 gap-1.5">
                {DETAIL_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => s.setReflectionQuality(lvl)}
                    className={cn(
                      "hud-button py-1.5 text-[11px] font-bold tracking-wider uppercase",
                      s.reflectionQuality === lvl && "border-primary bg-primary/20 text-primary-glow",
                    )}
                  >
                    {t(lvl)}
                  </button>
                ))}
              </div>
            </Row>

            <Row label={t("envDetail")}>
              <div className="grid grid-cols-3 gap-1.5">
                {DETAIL_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => s.setEnvDetail(lvl)}
                    className={cn(
                      "hud-button py-1.5 text-[11px] font-bold tracking-wider uppercase",
                      s.envDetail === lvl && "border-primary bg-primary/20 text-primary-glow",
                    )}
                  >
                    {t(lvl)}
                  </button>
                ))}
              </div>
            </Row>

            <ToggleRow
              id="fullscreen-switch"
              label={t("fullscreen")}
              checked={fullscreen.active}
              onCheckedChange={fullscreen.toggle}
            />

            <button
              type="button"
              onClick={s.resetGraphicsSettings}
              className="hud-button flex items-center justify-center gap-2 py-2 text-xs font-bold tracking-wider uppercase"
            >
              <RotateCcw className="size-3.5" />
              {t("restoreDefaults")}
            </button>
          </div>
        ) : null}

        {tab === "audio" ? (
          <div className="grid gap-4">
            <div className="flex items-center justify-between border border-border bg-black/25 px-3 py-2.5">
              <span className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase">
                {s.soundOn ? (
                  <Volume2 className="size-4 text-emerald-400" />
                ) : (
                  <VolumeX className="size-4 text-rose-400" />
                )}
                {s.soundOn ? t("soundOn") : t("soundOff")}
              </span>
              <button
                type="button"
                onClick={s.toggleSound}
                className={cn(
                  "px-3 py-1 text-[11px] font-bold tracking-wider uppercase",
                  s.soundOn
                    ? "bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                    : "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30",
                )}
              >
                {s.soundOn ? t("muteAudio") : t("soundOn")}
              </button>
            </div>

            <Row label={t("masterVolume")} value={`${s.masterVolume}%`}>
              <Slider
                aria-label={t("masterVolume")}
                value={[s.masterVolume]}
                max={100}
                step={5}
                onValueChange={(v) => s.setMasterVolume(v[0] ?? 100)}
              />
            </Row>

            <Row label={t("musicVolume")} value={`${s.musicVolume}%`}>
              <Slider
                aria-label={t("musicVolume")}
                value={[s.musicVolume]}
                max={100}
                step={5}
                onValueChange={(v) => s.setMusicVolume(v[0] ?? 60)}
              />
            </Row>

            <Row label={t("soundVolume")} value={`${s.sfxVolume}%`}>
              <Slider
                aria-label={t("soundVolume")}
                value={[s.sfxVolume]}
                max={100}
                step={5}
                onValueChange={(v) => s.setSfxVolume(v[0] ?? 80)}
              />
            </Row>

            <button
              type="button"
              onClick={s.resetAudioSettings}
              className="hud-button flex items-center justify-center gap-2 py-2 text-xs font-bold tracking-wider uppercase"
            >
              <RotateCcw className="size-3.5" />
              {t("restoreDefaults")}
            </button>
          </div>
        ) : null}

        {tab === "controls" ? (
          <div className="grid gap-4">
            <Row label={t("mouseSensitivity")} value={`${s.mouseSensitivity.toFixed(2)}×`}>
              <Slider
                aria-label={t("mouseSensitivity")}
                min={0.25}
                max={2.5}
                step={0.05}
                value={[s.mouseSensitivity]}
                onValueChange={(v) => s.setMouseSensitivity(v[0] ?? 1.0)}
              />
            </Row>

            <Row label={t("cameraDistance")} value={`${s.cameraDistance.toFixed(1)}m`}>
              <Slider
                aria-label={t("cameraDistance")}
                min={3.5}
                max={11.5}
                step={0.2}
                value={[s.cameraDistance]}
                onValueChange={(v) => s.setCameraDistance(v[0] ?? 6.4)}
              />
            </Row>

            <Row label={t("hudScale")} value={`${Math.round(s.hudScale * 100)}%`}>
              <Slider
                aria-label={t("hudScale")}
                min={0.85}
                max={1.25}
                step={0.05}
                value={[s.hudScale]}
                onValueChange={(v) => s.setHudScale(v[0] ?? 1.0)}
              />
            </Row>

            <Row label={t("language")}>
              <Select
                value={s.language}
                onValueChange={(v) => {
                  const match = LANGUAGES.find((l) => l.id === v);
                  if (match) s.setLanguage(match.id);
                }}
              >
                <SelectTrigger aria-label={t("language")} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Row>

            <button
              type="button"
              onClick={() => {
                s.setSettingsOpen(false);
                s.setTutorialOpen(true);
              }}
              className="hud-button flex items-center justify-center gap-2 py-2 text-xs font-bold tracking-wider uppercase"
            >
              <RotateCcw className="size-3.5 text-primary" />
              {t("restartTutorial")}
            </button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
