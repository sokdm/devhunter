"use client";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout";
import { Avatar, Badge, Button, Card, Input, Label, ProgressBar, Select } from "@/components/ui";
import { EDUCATION_LEVELS, LEARNING_GOALS, SUBJECTS } from "@nexora/shared";
import { api, authApi, describeRequestFailure, mediaApi, type SessionUser } from "@/lib/api";
import { gamificationApi } from "@/lib/gamification";
import { Upload, BadgeCheck } from "lucide-react";

interface Privacy { showCountry: boolean; showEmail: boolean; showRankings: boolean; showStreak: boolean; showAchievements: boolean; profileVisibility: string }

export default function ProfilePage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [privacy, setPrivacy] = useState<Privacy | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadsConfigured, setUploadsConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    authApi.me().then((r) => setUser(r.user)).catch(() => setError("Please log in to view your profile."));
    api.get<{ privacy: Privacy }>("/users/me/privacy").then((r) => setPrivacy(r.privacy)).catch(() => {});
    mediaApi.status().then((r) => setUploadsConfigured(r.configured)).catch(() => setUploadsConfigured(false));
  }, []);

  async function uploadAvatar(file: File) {
    setError("");
    setMessage("");
    if (file.size > 4 * 1024 * 1024) {
      setError("That image is larger than 4 MB. Please choose a smaller one.");
      return;
    }
    setUploadingAvatar(true);
    try {
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("The file could not be read."));
        reader.readAsDataURL(file);
      });
      const result = await mediaApi.uploadAvatar(image);
      setUser(result.user);
      setUploadsConfigured(true);
      setMessage("Avatar uploaded.");
    } catch (uploadError) {
      setError(describeRequestFailure(uploadError, "The avatar could not be uploaded."));
      if (uploadError instanceof Error && /not configured/i.test(uploadError.message)) setUploadsConfigured(false);
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api.patch<{ user: SessionUser }>("/users/me/profile", {
        displayName: fd.get("displayName"), country: fd.get("country") || undefined,
        preferredLanguage: fd.get("preferredLanguage"), avatarUrl: fd.get("avatarUrl") || undefined,
      });
      setUser(res.user); setMessage("Profile updated.");
    } catch { setError("Could not save profile."); }
  }
  async function savePrivacy(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api.patch<{ privacy: Privacy }>("/users/me/privacy", {
        showCountry: fd.get("showCountry") === "on", showEmail: fd.get("showEmail") === "on",
        showRankings: fd.get("showRankings") === "on", showStreak: fd.get("showStreak") === "on",
        showAchievements: fd.get("showAchievements") === "on", profileVisibility: fd.get("profileVisibility"),
      });
      setPrivacy(res.privacy); setMessage("Privacy settings saved.");
    } catch { setError("Could not save privacy settings."); }
  }
  async function logout() { await authApi.logout().catch(() => {}); window.location.href = "/login"; }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-extrabold">Profile</h1>
          <Button variant="secondary" onClick={logout}>Log out</Button>
        </div>
        {message && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{message}</p>}
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}

        {user && (
          <>
            <Card>
              <div className="flex flex-wrap items-center gap-5">
                <Avatar name={user.displayName} src={user.avatarUrl} size={72} />
                <div className="flex-1">
                  <h2 className="flex items-center gap-1.5 text-xl font-extrabold">
                    {user.displayName}
                    {user.verified && <BadgeCheck size={18} className="text-sky-500" aria-label="Verified by Nexora" />}
                  </h2>
                  {user.verified && <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">Verified student</p>}
                  <p className="text-sm text-ink-700/70 dark:text-mist-200">@{user.username} · {user.country ?? "Country hidden"} · {user.preferredLanguage ?? "en"}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Badge tone="brand">Level {user.level} · {user.levelName}</Badge>
                    <Badge tone="amber">{user.totalXp.toLocaleString()} XP</Badge>
                    <Badge tone="neutral">🔥 {user.currentStreak} day streak</Badge>
                    <Badge tone={user.emailVerified ? "green" : "amber"}>{user.emailVerified ? "Email verified" : "Email unverified"}</Badge>
                    <Badge tone="neutral">{user.role}</Badge>
                  </div>
                </div>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div><p className="text-sm font-semibold">Subjects</p><p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{user.subjectsOfInterest?.join(", ") || "Not set yet"}</p></div>
                <div><p className="text-sm font-semibold">Goals</p><p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{user.learningGoals?.join(", ") || "Not set yet"}</p></div>
              </div>
              <div className="mt-5"><ProgressBar value={user.totalXp % 1000} max={1000} label="Progress toward the next XP milestone" /></div>
            </Card>
            <RecognitionCard />

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <h2 className="font-bold">Edit profile</h2>
                <form onSubmit={saveProfile} className="mt-4 space-y-4">
                  <div><Label htmlFor="displayName">Display name</Label><Input id="displayName" name="displayName" defaultValue={user.displayName} required /></div>
                  <div><Label htmlFor="country">Country</Label><Input id="country" name="country" defaultValue={user.country ?? ""} /></div>
                  <div><Label htmlFor="preferredLanguage">Preferred language</Label><Select id="preferredLanguage" name="preferredLanguage" defaultValue={user.preferredLanguage ?? "en"}><option value="en">English</option><option value="es">Spanish</option><option value="fr">French</option><option value="yo">Yoruba</option><option value="ha">Hausa</option><option value="ig">Igbo</option></Select></div>
                  <div>
                    <Label htmlFor="avatarFile">Profile photo</Label>
                    <div className="mt-1 flex flex-wrap items-center gap-3">
                      <Avatar name={user.displayName} src={user.avatarUrl} size={48} />
                      <label
                        htmlFor="avatarFile"
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border border-mist-200 px-3.5 py-2 text-sm font-semibold text-ink-900 transition hover:bg-mist-100 dark:border-ink-700 dark:text-white dark:hover:bg-ink-800 ${uploadingAvatar ? "pointer-events-none opacity-60" : ""}`}
                      >
                        <Upload size={15} aria-hidden />
                        {uploadingAvatar ? "Uploading…" : user.avatarUrl ? "Replace photo" : "Upload photo"}
                      </label>
                      <input
                        id="avatarFile"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void uploadAvatar(file);
                          event.target.value = "";
                        }}
                      />
                      <span className="text-xs text-ink-700/60 dark:text-mist-200">PNG, JPEG or WebP · up to 4 MB</span>
                    </div>
                    {uploadsConfigured === false && (
                      <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                        Image uploads are not configured on this server yet — add the Cloudinary keys to the API service. You can paste an image link below instead.
                      </p>
                    )}
                  </div>
                  <div><Label htmlFor="avatarUrl">Or paste an image link</Label><Input id="avatarUrl" name="avatarUrl" type="url" defaultValue={user.avatarUrl ?? ""} placeholder="https://…" /></div>
                  <Button type="submit">Save profile</Button>
                </form>
              </Card>
              <Card>
                <h2 className="font-bold">Privacy settings</h2>
                {privacy ? (
                  <form onSubmit={savePrivacy} className="mt-4 space-y-3">
                    {([
                      ["showCountry", "Show my country"], ["showEmail", "Show my email"], ["showRankings", "Show my rankings"],
                      ["showStreak", "Show my streak"], ["showAchievements", "Show my achievements"],
                    ] as const).map(([key, label]) => (
                      <label key={key} className="flex items-center justify-between gap-3 text-sm"><span>{label}</span><input type="checkbox" name={key} defaultChecked={privacy[key]} className="h-4 w-4 accent-brand-600" /></label>
                    ))}
                    <div><Label htmlFor="profileVisibility">Profile visibility</Label>
                      <Select id="profileVisibility" name="profileVisibility" defaultValue={privacy.profileVisibility}>
                        <option value="public">Public</option><option value="friends">Friends only</option><option value="private">Private</option>
                      </Select></div>
                    <Button type="submit">Save privacy settings</Button>
                  </form>
                ) : <p className="mt-3 text-sm text-ink-700/75 dark:text-mist-200">Loading privacy settings…</p>}
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function RecognitionCard() {
  const [summary, setSummary] = useState<any>(null);
  const [badges, setBadges] = useState<any[]>([]);
  useEffect(() => {
    gamificationApi.summary().then(setSummary).catch(() => {});
    gamificationApi.badges().then(setBadges).catch(() => {});
  }, []);
  if (!summary) return null;
  return (
    <Card>
      <h2 className="font-bold">Recognition</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <Badge tone="green">{summary.tier.name}</Badge>
        <Badge tone="brand">{summary.league} league</Badge>
        <Badge tone="amber">Level {summary.level.level} · {summary.level.name}</Badge>
      </div>
      {badges.length === 0 ? (
        <p className="mt-3 text-sm text-ink-700/70 dark:text-mist-200">No badges yet — complete lessons, quizzes and streaks to earn your first.</p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {badges.map((b: any) => (
            <div key={b.badgeKey} className="rounded-xl border border-mist-200 p-3 dark:border-ink-700">
              <p className="text-2xl">{b.definition?.icon ?? "🏅"}</p>
              <p className="mt-1 font-semibold">{b.definition?.name ?? b.badgeKey}</p>
              <p className="text-xs text-ink-700/60 dark:text-mist-200">{b.definition?.description}</p>
              <p className="mt-1 text-xs">Earned {new Date(b.unlockedAt).toLocaleDateString()}</p>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-ink-700/60 dark:text-mist-200">Tiers and badges are earned through legitimate performance and are permanent. Weekly rank resets every Monday; lifetime XP and levels do not.</p>
    </Card>
  );
}
