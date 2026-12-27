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
  const [editingProfile, setEditingProfile] = useState(false);
  const [editingPrivacy, setEditingPrivacy] = useState(false);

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
        preferredLanguage: fd.get("preferredLanguage"),
      });
      setUser(res.user);
      setEditingProfile(false);
      setMessage("Profile saved. Your details are up to date.");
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
      setPrivacy(res.privacy);
      setEditingPrivacy(false);
      setMessage("Privacy settings saved.");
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
                    {user.verified && <BadgeCheck size={26} className="text-emerald-500" aria-label="Verified by Nexora" />}
                  </h2>
                  {user.verified && (
                    <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900">
                      <BadgeCheck size={14} aria-hidden /> Verified student
                    </span>
                  )}
                  <p className="text-sm text-ink-700/70 dark:text-mist-200">@{user.username} · {user.country ?? "Country hidden"} · {user.preferredLanguage ?? "en"}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Badge tone="brand">Level {user.level} · {user.levelName}</Badge>
                    <Badge tone="amber">{(Number(user.totalXp) || 0).toLocaleString()} XP</Badge>
                    <Badge tone="neutral">🔥 {Number(user.currentStreak) || 0} day streak</Badge>
                    <Badge tone={user.emailVerified ? "green" : "amber"}>{user.emailVerified ? "Email verified" : "Email unverified"}</Badge>
                    <Badge tone="neutral">{user.role}</Badge>
                  </div>
                </div>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div><p className="text-sm font-semibold">Subjects</p><p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{user.subjectsOfInterest?.join(", ") || "Not set yet"}</p></div>
                <div><p className="text-sm font-semibold">Goals</p><p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{user.learningGoals?.join(", ") || "Not set yet"}</p></div>
              </div>
              <div className="mt-5"><ProgressBar value={(Number(user.totalXp) || 0) % 1000} max={1000} label="Progress toward the next XP milestone" /></div>
            </Card>
            <RecognitionCard />

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold">Your details</h2>
                  {!editingProfile && (
                    <button type="button" onClick={() => setEditingProfile(true)} className="rounded-full border border-mist-200 px-3 py-1.5 text-xs font-semibold text-ink-700 transition hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
                      Edit profile
                    </button>
                  )}
                </div>
                {!editingProfile ? (
                  <dl className="mt-4 space-y-3 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-ink-700/60 dark:text-mist-200">Display name</dt><dd className="font-semibold">{user.displayName}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-ink-700/60 dark:text-mist-200">Country</dt><dd className="font-semibold">{user.country || "Not set"}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-ink-700/60 dark:text-mist-200">Language</dt><dd className="font-semibold uppercase">{user.preferredLanguage ?? "en"}</dd></div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-ink-700/60 dark:text-mist-200">Profile photo</dt>
                      <dd>
                        <label htmlFor="avatarFileSaved" className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-mist-200 px-3 py-1 text-xs font-semibold dark:border-ink-700 ${uploadingAvatar ? "pointer-events-none opacity-60" : ""}`}>
                          <Upload size={13} aria-hidden /> {uploadingAvatar ? "Uploading…" : user.avatarUrl ? "Replace photo" : "Upload photo"}
                        </label>
                        <input
                          id="avatarFileSaved"
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void uploadAvatar(file);
                            event.target.value = "";
                          }}
                        />
                      </dd>
                    </div>
                  </dl>
                ) : (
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
                          Photo uploads are not configured on this server yet — an administrator needs to add the Cloudinary keys to the API.
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit">Save profile</Button>
                      <Button type="button" variant="secondary" onClick={() => setEditingProfile(false)}>Cancel</Button>
                    </div>
                  </form>
                )}
              </Card>
              <Card>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold">Privacy settings</h2>
                  {privacy && !editingPrivacy && (
                    <button type="button" onClick={() => setEditingPrivacy(true)} className="rounded-full border border-mist-200 px-3 py-1.5 text-xs font-semibold text-ink-700 transition hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
                      Change
                    </button>
                  )}
                </div>
                {privacy && !editingPrivacy ? (
                  <ul className="mt-4 space-y-2 text-sm">
                    {([
                      ["showCountry", "Show my country"], ["showEmail", "Show my email"], ["showRankings", "Show my rankings"],
                      ["showStreak", "Show my streak"], ["showAchievements", "Show my achievements"],
                    ] as const).map(([key, label]) => (
                      <li key={key} className="flex items-center justify-between gap-3">
                        <span className="text-ink-700/80 dark:text-mist-200">{label}</span>
                        <Badge tone={privacy[key] ? "green" : "neutral"}>{privacy[key] ? "On" : "Off"}</Badge>
                      </li>
                    ))}
                    <li className="flex items-center justify-between gap-3 border-t border-mist-100 pt-2 dark:border-ink-800">
                      <span className="text-ink-700/80 dark:text-mist-200">Profile visibility</span>
                      <Badge tone="brand">{privacy.profileVisibility}</Badge>
                    </li>
                  </ul>
                ) : privacy ? (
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
                    <div className="flex gap-2">
                      <Button type="submit">Save privacy settings</Button>
                      <Button type="button" variant="secondary" onClick={() => setEditingPrivacy(false)}>Cancel</Button>
                    </div>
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
