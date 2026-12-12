import {
  Calendar,
  Coins,
  Gem,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { useAuth } from "../auth/authStore";
import { MODES, type GameMode } from "../data";
import { useT } from "../i18n";
import {
  recordAdminTournamentScore,
  refreshTournaments,
  registerTournamentTeam,
  saveAdminTournament,
} from "../multiplayer/competitiveClient";
import { useMultiplayer } from "../multiplayer/multiplayerStore";
import type { TournamentRecord } from "../multiplayer/protocol";
import { connectMultiplayer } from "../multiplayer/socketClient";
import { useGame } from "../store";

const ADMIN_EMAIL = "raopiyush765@gmail.com";

export function TournamentModal() {
  const t = useT();
  const activeModal = useGame((s) => s.activeModal);
  const setActiveModal = useGame((s) => s.setActiveModal);
  const tournaments = useMultiplayer((s) => s.tournaments);
  const username = useMultiplayer((s) => s.username);
  const profile = useAuth((s) => s.profile);

  const open = activeModal === "tournaments";
  const isAdmin = Boolean(profile?.email && profile.email.toLowerCase() === ADMIN_EMAIL);

  const [selectedId, setSelectedId] = useState<string>("");
  const [tab, setTab] = useState<"lobby" | "leaderboard" | "admin">("lobby");
  const [teamName, setTeamName] = useState("");
  const [membersInput, setMembersInput] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Admin create form state
  const [newTitle, setNewTitle] = useState("Ember Weekend Clash");
  const [newMode, setNewMode] = useState<GameMode>("squad");
  const [newPrizeCoins, setNewPrizeCoins] = useState(5000);
  const [newPrizeGems, setNewPrizeGems] = useState(150);
  const [scoreTeam, setScoreTeam] = useState("");
  const [scorePlace, setScorePlace] = useState(1);
  const [scoreElims, setScoreElims] = useState(4);

  useEffect(() => {
    if (!open) return;
    connectMultiplayer();
    void refreshTournaments();
  }, [open]);

  if (!open) return null;

  const active: TournamentRecord | null =
    tournaments.find((item) => item.id === selectedId) ?? tournaments[0] ?? null;

  const sortedTeams = active
    ? active.teams.toSorted((a, b) => b.points - a.points || b.wins - a.wins || b.eliminations - a.eliminations)
    : [];

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    if (!active || !teamName.trim()) return;
    setFeedback(null);
    const members = membersInput
      .split(",")
      .map((m) => m.trim())
      .filter((m) => m.length > 0);
    const allMembers = members.length > 0 ? members : [profile?.username ?? username];
    const res = await registerTournamentTeam(active.id, teamName.trim(), allMembers);
    if (res.ok) {
      setFeedback(`Registered "${teamName.trim()}" successfully.`);
      setTeamName("");
      setMembersInput("");
    } else {
      setFeedback(res.error);
    }
  }

  async function handleAdminCreate(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const res = await saveAdminTournament({
      title: newTitle.trim(),
      mode: newMode,
      status: "registration",
      startTimeIso: new Date(Date.now() + 3600_000).toISOString(),
      prizeCoins: newPrizeCoins,
      prizeGems: newPrizeGems,
      maxTeams: 16,
      rules: [
        "No cheating, exploits, or teaming outside squad.",
        "Points: #1 = 12pts, #2 = 9pts, #3 = 7pts + 1pt per elimination.",
        "Server-verified scores decide final leaderboard ranking.",
      ],
    });
    setFeedback(res.ok ? "Tournament saved." : res.error);
  }

  async function handleRecordScore(e: FormEvent) {
    e.preventDefault();
    if (!active || !scoreTeam) return;
    const res = await recordAdminTournamentScore({
      tournamentId: active.id,
      teamName: scoreTeam,
      placement: scorePlace,
      eliminations: scoreElims,
    });
    setFeedback(res.ok ? "Server score updated." : res.error);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("tournaments")}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="hud-panel flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border border-border bg-card/96 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="size-6 text-amber-400" />
            <h2 className="font-display text-3xl leading-none tracking-wider uppercase">
              {t("tournaments")}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshTournaments()}
              className="hud-button flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase"
            >
              <RefreshCw className="size-3.5" />
              {t("refresh")}
            </button>
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              aria-label={t("close")}
              className="hud-button grid size-9 place-items-center"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-border bg-secondary/30 px-5 py-2">
          <button
            type="button"
            onClick={() => setTab("lobby")}
            className={`px-3 py-1.5 text-xs font-bold tracking-wider uppercase ${
              tab === "lobby" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {t("tournamentLobby")}
          </button>
          <button
            type="button"
            onClick={() => setTab("leaderboard")}
            className={`px-3 py-1.5 text-xs font-bold tracking-wider uppercase ${
              tab === "leaderboard" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {t("leaderboard")}
          </button>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => setTab("admin")}
              className={`flex items-center gap-1 px-3 py-1.5 text-xs font-bold tracking-wider uppercase ${
                tab === "admin" ? "bg-rose-600 text-white" : "text-rose-300"
              }`}
            >
              <ShieldCheck className="size-3.5" />
              {t("adminManage")}
            </button>
          ) : null}
        </div>

        {feedback ? (
          <div className="border-b border-primary/40 bg-primary/15 px-5 py-2 text-xs font-bold text-primary-glow">
            {feedback}
          </div>
        ) : null}

        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
          {/* Tournament Selector */}
          <div className="flex flex-col gap-2">
            {tournaments.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`border p-3 text-left transition ${
                  active?.id === item.id
                    ? "border-primary bg-primary/15"
                    : "border-border bg-secondary/40 hover:border-primary/60"
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                  <span className="text-primary-glow">{item.mode}</span>
                  <span className="border border-border px-1.5 py-0.5 text-emerald-300">
                    {item.status}
                  </span>
                </div>
                <div className="mt-1 font-display text-2xl leading-none tracking-wide text-foreground">
                  {item.title}
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1 text-gold">
                    <Coins className="size-3" /> {item.prizeCoins}
                  </span>
                  <span className="flex items-center gap-1 text-diamond">
                    <Gem className="size-3" /> {item.prizeGems}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="size-3" /> {item.teams.length}/{item.maxTeams}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Detail Column */}
          <div className="flex flex-col gap-4">
            {tab === "lobby" && active ? (
              <>
                <div className="border border-border bg-secondary/35 p-4">
                  <h3 className="font-display text-3xl leading-none tracking-wider text-foreground">
                    {active.title}
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3.5 text-primary" />
                      {new Date(active.startTimeIso).toLocaleString()}
                    </span>
                    <span className="text-gold font-bold">{active.prizeCoins} Coins</span>
                    <span className="text-diamond font-bold">{active.prizeGems} Gems</span>
                  </div>
                  <div className="mt-3 grid gap-1 text-xs text-muted-foreground">
                    {active.rules.map((r, i) => (
                      <div key={i}>• {r}</div>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={(e) => void handleRegister(e)}
                  className="grid gap-3 border border-border bg-secondary/35 p-4"
                >
                  <div className="font-display text-2xl tracking-wide text-primary-glow uppercase">
                    {t("registerTeam")}
                  </div>
                  <input
                    type="text"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="Team Name (e.g. Ember Hawks)"
                    maxLength={24}
                    className="border border-border bg-background/70 px-3 py-2 text-sm text-foreground"
                  />
                  <input
                    type="text"
                    value={membersInput}
                    onChange={(e) => setMembersInput(e.target.value)}
                    placeholder="Teammates comma-separated (optional)"
                    maxLength={90}
                    className="border border-border bg-background/70 px-3 py-2 text-sm text-foreground"
                  />
                  <button
                    type="submit"
                    disabled={active.status === "completed" || !teamName.trim()}
                    className="play-button hud-cut py-2 font-display text-2xl tracking-wider uppercase disabled:opacity-50"
                  >
                    {t("registerTeam")}
                  </button>
                </form>
              </>
            ) : null}

            {tab === "leaderboard" && active ? (
              <div className="overflow-x-auto border border-border bg-secondary/25">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-secondary/60 text-[11px] uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Team</th>
                      <th className="px-3 py-2">Members</th>
                      <th className="px-3 py-2">Points</th>
                      <th className="px-3 py-2">Elims</th>
                      <th className="px-3 py-2">Wins</th>
                      <th className="px-3 py-2">Best</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedTeams.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                          No teams registered yet.
                        </td>
                      </tr>
                    ) : (
                      sortedTeams.map((team, idx) => (
                        <tr key={team.teamName} className="border-b border-border/50">
                          <td className="px-3 py-2 font-mono font-bold text-primary-glow">
                            #{idx + 1}
                          </td>
                          <td className="px-3 py-2 font-bold text-foreground">{team.teamName}</td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {team.members.join(", ")}
                          </td>
                          <td className="px-3 py-2 font-mono font-bold text-amber-300">
                            {team.points}
                          </td>
                          <td className="px-3 py-2 font-mono text-orange-300">{team.eliminations}</td>
                          <td className="px-3 py-2 font-mono text-emerald-300">{team.wins}</td>
                          <td className="px-3 py-2 font-mono">
                            {team.bestPlacement > 0 ? `#${team.bestPlacement}` : "-"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : null}

            {tab === "admin" && isAdmin ? (
              <div className="grid gap-4">
                <form
                  onSubmit={(e) => void handleAdminCreate(e)}
                  className="grid gap-3 border border-rose-500/40 bg-rose-950/20 p-4"
                >
                  <div className="flex items-center gap-2 font-display text-2xl text-rose-300 uppercase">
                    <Plus className="size-5" />
                    Create Tournament
                  </div>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Tournament Title"
                    className="border border-border bg-background/70 px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    {MODES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setNewMode(m)}
                        className={`border py-1.5 text-xs font-bold uppercase ${
                          newMode === m ? "border-primary bg-primary text-primary-foreground" : "border-border"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      value={newPrizeCoins}
                      onChange={(e) => setNewPrizeCoins(Number(e.target.value))}
                      className="border border-border bg-background/70 px-3 py-1.5 text-sm"
                      placeholder="Prize Coins"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newPrizeGems}
                      onChange={(e) => setNewPrizeGems(Number(e.target.value))}
                      className="border border-border bg-background/70 px-3 py-1.5 text-sm"
                      placeholder="Prize Gems"
                    />
                  </div>
                  <button
                    type="submit"
                    className="play-button hud-cut py-2 font-display text-2xl tracking-wider uppercase"
                  >
                    Publish Tournament
                  </button>
                </form>

                {active && active.teams.length > 0 ? (
                  <form
                    onSubmit={(e) => void handleRecordScore(e)}
                    className="grid gap-3 border border-border bg-secondary/30 p-4"
                  >
                    <div className="font-display text-2xl text-primary-glow uppercase">
                      Record Verified Match Score ({active.title})
                    </div>
                    <select
                      value={scoreTeam}
                      onChange={(e) => setScoreTeam(e.target.value)}
                      className="border border-border bg-background/80 px-3 py-2 text-sm"
                    >
                      <option value="">Select Team...</option>
                      {active.teams.map((tm) => (
                        <option key={tm.teamName} value={tm.teamName}>
                          {tm.teamName}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-xs">
                        Placement
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={scorePlace}
                          onChange={(e) => setScorePlace(Number(e.target.value))}
                          className="mt-1 w-full border border-border bg-background/70 px-2 py-1.5"
                        />
                      </label>
                      <label className="text-xs">
                        Eliminations
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={scoreElims}
                          onChange={(e) => setScoreElims(Number(e.target.value))}
                          className="mt-1 w-full border border-border bg-background/70 px-2 py-1.5"
                        />
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={!scoreTeam}
                      className="hud-button py-2 text-xs font-bold tracking-wider uppercase disabled:opacity-50"
                    >
                      Apply Server Score
                    </button>
                  </form>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
