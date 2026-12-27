"use client";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout";
import { Badge, Button, Card, EmptyState, Input, Select } from "@/components/ui";
import { getCommunitySocket } from "@/lib/community";
import { gamificationApi } from "@/lib/gamification";
import { Swords, Timer } from "lucide-react";

interface BattleQuestion { id: string; type: string; stem: string; options: string[]; marks: number; roundSeconds: number; round: number; total: number; deadline: number }

export default function BattlePage() {
  const [subject, setSubject] = useState("General");
  const [state, setState] = useState<"idle" | "queued" | "countdown" | "playing" | "done">("idle");
  const [question, setQuestion] = useState<BattleQuestion | null>(null);
  const [battleId, setBattleId] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<any[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    gamificationApi.battleHistory().then(setHistory).catch(() => {});
    const socket = getCommunitySocket();
    setConnected(socket.connected);
    const onConnect = () => { setConnected(true); setError(""); };
    const onDisconnect = () => {
      setConnected(false);
      setState("idle");
      setQuestion(null);
      setBattleId(null);
      setError("Connection paused. Please reconnect and try again.");
    };
    const onConnectError = () => { setConnected(false); setError("Live battles are temporarily unavailable. Check your connection and try again."); };
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("battle:queued", () => setState("queued"));
    socket.on("battle:matched", ({ battleId: id }: any) => { setBattleId(id); setState("countdown"); });
    socket.on("battle:join-room", ({ battleId: id }: any) => socket.emit("battle:join-room", { battleId: id }));
    socket.on("battle:countdown", () => setState("countdown"));
    socket.on("battle:question", (q: BattleQuestion) => { setQuestion(q); setFeedback(null); setState("playing"); });
    socket.on("battle:answer-accepted", (r: { correct: boolean }) => setFeedback(r.correct ? "Correct! +100" : "Not quite — the next round starts soon."));
    socket.on("battle:result", (r: any) => { setResult(r); setState("done"); setQuestion(null); });
    socket.on("error", () => setError("That battle action could not be completed. Please try again."));
    return () => {
      socket.off("connect", onConnect); socket.off("disconnect", onDisconnect); socket.off("connect_error", onConnectError);
      socket.off("battle:queued"); socket.off("battle:matched"); socket.off("battle:join-room");
      socket.off("battle:countdown"); socket.off("battle:question"); socket.off("battle:answer-accepted");
      socket.off("battle:result"); socket.off("error");
    };
  }, []);

  const find = () => {
    setError(""); setResult(null);
    const socket = getCommunitySocket();
    if (!socket.connected) { setConnected(false); setError("Live battles are temporarily unavailable. Check your connection and try again."); return; }
    socket.emit("battle:quick", { subject });
  };
  const answer = (option: string) => {
    if (!battleId) return;
    getCommunitySocket().emit("battle:answer", { battleId, answer: option });
  };

  return (
    <AppShell>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Swords size={24} /> Live quiz battles</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Challenge another learner to a quick one-on-one quiz. Answer each question before time runs out and see who scores highest.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <Card className="mt-5">
        {state === "idle" && (
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <Select className="sm:w-auto sm:min-w-52" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="General">General</option><option value="Mathematics">Mathematics</option><option value="Science">Science</option>
              <option value="Programming">Programming</option><option value="English">English</option><option value="Biology">Biology</option>
            </Select>
            <Button className="w-full sm:w-auto" disabled={!connected} onClick={find}>Find opponent</Button>
          </div>
        )}
        {state === "queued" && <p className="font-semibold">Waiting for an opponent in {subject}…</p>}
        {state === "countdown" && <p className="font-semibold">Battle found! Get ready — the first question is coming…</p>}
        {state === "playing" && question && (
          <div>
            <p className="flex items-center gap-2 text-sm font-bold"><Timer size={15} /> Round {question.round} of {question.total} · {question.roundSeconds}s per round</p>
            <p className="mt-3 text-lg font-bold">{question.stem}</p>
            <div className="mt-4 space-y-2">
              {question.options.map((opt) => (
                <button key={opt} onClick={() => answer(opt)} className="block w-full rounded-xl border border-mist-200 px-4 py-3 text-left text-sm font-medium hover:bg-mist-50 dark:border-ink-700 dark:hover:bg-ink-800">{opt}</button>
              ))}
            </div>
            {feedback && <p className="mt-3 font-semibold">{feedback}</p>}
          </div>
        )}
        {state === "done" && result && (
          <div>
            <p className="text-lg font-extrabold">{result.winner ? `${result.winner.username} wins the battle!` : "Battle finished"}</p>
            <ol className="mt-3 space-y-1">
              {result.standings.map((s: any) => <li key={s.userId} className="text-sm font-medium">{s.username} — {s.score} pts · {s.correct} correct</li>)}
            </ol>
            <Button className="mt-4" onClick={() => setState("idle")}>Play again</Button>
          </div>
        )}
      </Card>
      <Card className="mt-5">
        <h2 className="font-bold">Match history</h2>
        {history.length === 0 ? <EmptyState title="No battles yet" body="Your finished battles appear here." /> : (
          <ul className="mt-3 divide-y divide-mist-100 dark:divide-ink-800">
            {history.map((h: any) => <li key={h._id} className="py-2 text-sm">{h.kind} · {h.subject} — {h.status}{h.winner ? ` · winner ${String(h.winner)}` : ""} · {new Date(h.createdAt).toLocaleString()}</li>)}
          </ul>
        )}
      </Card>
    </AppShell>
  );
}
