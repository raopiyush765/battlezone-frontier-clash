import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { QUALITIES } from "../data";
import { LANGUAGES, useT } from "../i18n";
import { useGame } from "../store";
import { useFullscreen } from "./controls";

function Row({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between text-sm font-semibold tracking-wider uppercase">
        <span className="text-muted-foreground">{label}</span>
        {value ? <span className="text-primary-glow">{value}</span> : null}
      </div>
      {children}
    </div>
  );
}

export function SettingsDialog() {
  const t = useT();
  const s = useGame();
  const fullscreen = useFullscreen();
  return (
    <Dialog open={s.settingsOpen} onOpenChange={s.setSettingsOpen}>
      <DialogContent className="max-w-md gap-6 border-border bg-card/90 backdrop-blur-md">
        <DialogHeader>
          <DialogTitle className="font-display text-4xl leading-none tracking-wide">
            {t("settings")}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("settings")}</DialogDescription>
        </DialogHeader>

        <Row label={t("graphics")}>
          <div className="grid grid-cols-3 gap-2">
            {QUALITIES.map((q) => (
              <button
                key={q}
                type="button"
                aria-pressed={s.quality === q}
                onClick={() => s.setQuality(q)}
                className={cn(
                  "hud-button py-2 text-sm font-bold tracking-widest uppercase",
                  s.quality === q && "border-primary bg-primary text-primary-foreground",
                )}
              >
                {t(q)}
              </button>
            ))}
          </div>
        </Row>

        <Row label={t("soundVolume")} value={`${s.sfxVolume}%`}>
          <Slider
            aria-label={t("soundVolume")}
            value={[s.sfxVolume]}
            max={100}
            step={5}
            onValueChange={(v) => s.setSfxVolume(v[0] ?? 0)}
          />
        </Row>

        <Row label={t("musicVolume")} value={`${s.musicVolume}%`}>
          <Slider
            aria-label={t("musicVolume")}
            value={[s.musicVolume]}
            max={100}
            step={5}
            onValueChange={(v) => s.setMusicVolume(v[0] ?? 0)}
          />
        </Row>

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

        <div className="flex items-center justify-between">
          <label
            htmlFor="fullscreen-switch"
            className="text-sm font-semibold tracking-wider text-muted-foreground uppercase"
          >
            {t("fullscreen")}
          </label>
          <Switch
            id="fullscreen-switch"
            checked={fullscreen.active}
            onCheckedChange={fullscreen.toggle}
          />
        </div>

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
      </DialogContent>
    </Dialog>
  );
}
