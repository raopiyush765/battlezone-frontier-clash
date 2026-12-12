import { CheckCircle2, Flag, X } from "lucide-react";
import { useState, type FormEvent } from "react";

import { useT } from "../i18n";
import { submitPlayerReport } from "../multiplayer/competitiveClient";
import type { ReportCategory } from "../multiplayer/protocol";
import { useGame } from "../store";

const CATEGORIES: readonly { id: ReportCategory; label: string }[] = [
  { id: "cheating", label: "Cheating / Speed Hack / Aimbot" },
  { id: "exploiting", label: "Map or Inventory Exploit" },
  { id: "teaming", label: "Unfair Teaming" },
  { id: "harassment", label: "Harassment / Abusive Behavior" },
  { id: "other", label: "Other Violation" },
];

export function ReportModal() {
  const t = useT();
  const activeModal = useGame((s) => s.activeModal);
  const setActiveModal = useGame((s) => s.setActiveModal);
  const reportTarget = useGame((s) => s.reportTarget);

  const [category, setCategory] = useState<ReportCategory>("cheating");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (activeModal !== "report") return null;

  const targetName = reportTarget ?? "Unknown Player";
  const targetId = targetName.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    const res = await submitPlayerReport(
      targetId,
      targetName,
      category,
      description,
    );
    setSubmitting(false);
    if (res.ok) {
      setConfirmation(`Report #${res.data.reportId} logged for admin review.`);
      setDescription("");
    } else {
      setError(res.error);
    }
  }

  function handleClose() {
    setConfirmation(null);
    setError(null);
    setActiveModal(null);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("reportPlayer")}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md"
    >
      <div className="hud-panel w-full max-w-md border border-border bg-card/96 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Flag className="size-5 text-rose-400" />
            <h2 className="font-display text-3xl leading-none tracking-wider uppercase">
              {t("reportPlayer")}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t("close")}
            className="hud-button grid size-8 place-items-center"
          >
            <X className="size-4" />
          </button>
        </div>

        {confirmation ? (
          <div className="grid gap-4 py-4 text-center">
            <CheckCircle2 className="mx-auto size-12 text-emerald-400" />
            <p className="text-sm font-bold text-foreground">{confirmation}</p>
            <button
              type="button"
              onClick={handleClose}
              className="play-button hud-cut py-2 font-display text-2xl tracking-wider uppercase"
            >
              {t("close")}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-3">
            <div className="border border-border bg-secondary/45 px-3 py-2 text-xs">
              <span className="text-muted-foreground uppercase">Target: </span>
              <span className="font-bold text-foreground">{targetName}</span>
            </div>

            <div className="grid gap-1.5">
              <label htmlFor="report-category" className="text-xs font-bold tracking-wider uppercase">
                Reason Category
              </label>
              <select
                id="report-category"
                value={category}
                onChange={(e) => {
                  const v = e.target.value;
                  if (
                    v === "cheating" ||
                    v === "exploiting" ||
                    v === "harassment" ||
                    v === "teaming" ||
                    v === "other"
                  ) {
                    setCategory(v);
                  }
                }}
                className="border border-border bg-secondary px-3 py-2 text-sm text-foreground"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-1.5">
              <label htmlFor="report-desc" className="text-xs font-bold tracking-wider uppercase">
                Details (optional)
              </label>
              <textarea
                id="report-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                maxLength={240}
                placeholder="Describe what happened..."
                className="border border-border bg-secondary px-3 py-2 text-sm text-foreground"
              />
            </div>

            {error ? (
              <div className="border border-rose-500/50 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="play-button hud-cut py-2.5 font-display text-2xl tracking-wider uppercase disabled:opacity-50"
            >
              {submitting ? "Submitting..." : t("submitReport")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
