"use client";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout";
import { Badge, Button, Card, EmptyState, Input, TextArea } from "@/components/ui";
import { communityApi } from "@/lib/community";
import { describeRequestFailure } from "@/lib/api";
import { Ban, Flag, Gavel, ShieldAlert } from "lucide-react";

export default function ModerationPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [blocks, setBlocks] = useState<any[]>([]);
  const [audit, setAudit] = useState<any[]>([]);
  const [isModerator, setIsModerator] = useState(false);
  const [appeal, setAppeal] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = () => {
    communityApi.myBlocks().then(setBlocks).catch((error) => setError(describeRequestFailure(error, "Blocked accounts could not be loaded.")));
    communityApi.moderationReports().then((r) => { setReports(r); setIsModerator(true); }).catch(() => setIsModerator(false));
    communityApi.auditLog().then(setAudit).catch(() => {});
  };
  useEffect(load, []);

  const resolve = async (id: string, resolution: "resolved" | "dismissed") => {
    try { await communityApi.resolveReport(id, resolution); load(); } catch (e: any) { setError(e.message); }
  };

  return (
    <AppShell>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><ShieldAlert size={24} /> Safety &amp; moderation</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Report anything inappropriate, block users, and appeal restrictions. Moderators review reports with a full audit log.</p>
      {notice && <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="flex items-center gap-2 font-bold"><Ban size={18} /> Blocked users</h2>
          {blocks.length === 0 ? <EmptyState title="No blocked users" body="Blocked users cannot message you, reply to you, or appear in your chats." /> : (
            <ul className="mt-3 divide-y divide-mist-100 dark:divide-ink-800">
              {blocks.map((b) => (
                <li key={b._id} className="flex items-center gap-3 py-3">
                  <span className="flex-1 font-semibold">{b.blocked?.displayName ?? b.blocked} <span className="text-xs text-ink-700/60 dark:text-mist-200">@{b.blocked?.username}</span></span>
                  <Button variant="ghost" onClick={async () => { await communityApi.unblockUser(b.blocked.username); load(); }}>Unblock</Button>
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-6 font-bold">File an appeal</h3>
          <p className="mt-1 text-sm text-ink-700/70 dark:text-mist-200">If you were muted, restricted or suspended, explain here. Moderators review appeals in order.</p>
          <TextArea className="mt-2" value={appeal} onChange={(e) => setAppeal(e.target.value)} placeholder="What happened, and why should the restriction be lifted?" />
          <Button className="mt-3" onClick={async () => { try { await communityApi.fileAppeal(appeal); setNotice("Appeal submitted."); setAppeal(""); } catch (e: any) { setError(e.message); } }}>Submit appeal</Button>
        </Card>
        <Card>
          <h2 className="flex items-center gap-2 font-bold"><Flag size={18} /> Report queue {isModerator && <Badge tone="brand">Moderator</Badge>}</h2>
          {!isModerator ? <EmptyState title="Moderator access required" body="Only community moderators see the queue. Reports you file are reviewed privately." /> : reports.length === 0 ? <EmptyState title="Queue is clear" body="No open reports. Well done." /> : (
            <ul className="mt-3 space-y-3">
              {reports.map((r) => (
                <li key={r._id} className="rounded-xl border border-mist-200 p-3 dark:border-ink-700">
                  <p className="font-semibold">{r.targetType}: {r.targetId}</p>
                  <p className="text-sm text-ink-700/80 dark:text-mist-200">{r.reason} — {r.details}</p>
                  <p className="text-xs text-ink-700/60 dark:text-mist-200">Reported by {r.reporter?.username} · {new Date(r.createdAt).toLocaleString()} · {r.status}</p>
                  {r.status === "open" && <span className="mt-2 flex gap-2"><Button onClick={() => resolve(r._id, "resolved")}>Uphold</Button><Button variant="ghost" onClick={() => resolve(r._id, "dismissed")}>Dismiss</Button></span>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {isModerator && (
        <Card className="mt-6">
          <h2 className="flex items-center gap-2 font-bold"><Gavel size={18} /> Audit log</h2>
          {audit.length === 0 ? <EmptyState title="No actions yet" body="Moderation actions appear here for accountability." /> : (
            <ul className="mt-3 divide-y divide-mist-100 dark:divide-ink-800">
              {audit.map((a) => <li key={a._id} className="py-2 text-sm"><span className="font-semibold">{a.action}</span> on {a.targetType} {a.targetId} — by {a.actor?.username} · {new Date(a.createdAt).toLocaleString()}</li>)}
            </ul>
          )}
        </Card>
      )}
    </AppShell>
  );
}
