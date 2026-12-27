# Admin guide: verification, bans and plans

Everything below is enforced by the API. The console only drives it.

## Verify a student (green badge)

Admin → **Users** → the **Verify** button on a row.

- Granting sets `verified: true` plus `verifiedAt` / `verifiedBy` and writes an
  audit entry (`user.verify`). Removing it clears all three (`user.unverify`).
- The badge is **green** everywhere students see it: profile, student page,
  community messages, group member lists and Discover.
- Verified students are **sorted first** in user search, Discover and the admin
  user list, then by XP. A badge therefore changes visibility, not just looks.

## Ban and unban

Admin → **Users** → **Ban** (asks for a reason) or **Unban**.

- A ban sets `status: "suspended"`, records `banReason`, `bannedAt` and
  `bannedBy`, and **revokes every refresh token** so an existing session stops
  working on the next request.
- The sign-in screen reports the ban with its reason
  (`ACCOUNT_BANNED`), so students know why and who to contact.
- Unbanning restores `status: "active"` and clears the ban metadata. XP, streak,
  lessons and messages are untouched.
- Admin and super-admin accounts cannot be banned from this screen, and nobody
  can ban or suspend their own account.
- Search the list by name, username or email, and filter by **verified** or
  **banned**.

## Add and publish plans

Admin → **Plans** → **New plan** (or **Edit** on an existing row).

| Field | What it does |
| --- | --- |
| Plan name | Shown on the card and used to build a unique slug |
| Enforced tier | The real entitlement template (`free`, `go`, `pro`, `plus`) the API grants |
| Tagline / description | Card copy |
| Price shown to students | Shown **exactly as typed**. Empty means "Price to be announced" — the app never invents a number |
| Currency / billing | Display metadata (`NGN`, per month, per year, one-time) |
| Features | One per line; only claim what the tier enforces |
| Badge | e.g. "Most popular" |
| Highlight | Draws the card as recommended |
| Live for students | Off hides it from every storefront |
| Checkout URL | Leave empty until your gateway is live; the button then reads "Payments coming soon" |

Saved plans appear immediately on:

- the landing page **Plans** section,
- `/pricing`,
- the **Your plan** upgrade panel on the student dashboard (the student's current
  tier is marked rather than sold back to them).

Limits shown on a card come from the enforced tier, so a plan can never promise
more than the API allows. The four tier plans seed themselves the first time the
Plans page is opened, and every plan action is audited
(`plan.create`, `plan.update`, `plan.delete`).

### When the payment gateway is ready

1. Create a checkout link per plan in your provider.
2. Paste it into **Checkout URL** for that plan — the CTA becomes a direct link.
3. Point the provider's webhook at the API and map its payload to
   `User.plan` (`free`, `go`, `pro`, `plus`) plus `planUpdatedAt`. Nothing in the
   storefront needs to change: the plan row already knows which tier it sells.

## Quiz bank (Admin → Quizzes)

Quizzes are generated automatically. **You never write or upload questions.**
This screen exists to watch quality and step in only where the verifier was
unsure.

- **Monitoring cards** — how many questions have been generated, how many are
  live, how many wait for review, how many are flagged, generation in the last
  24 hours, and the accuracy of questions actually served (calibration: a
  question everyone gets wrong is usually broken, one everyone gets right is too
  easy).
- **Bank by subject** — where the bank is thick or thin.
- **Quality queue** — filter by `draft`, `flagged`, `published` or `rejected`,
  search by stem/subject/topic, and approve, flag or reject. Approved questions
  are served to students immediately; flagged and rejected ones never are.
- **Expand the bank** — pre-generate questions for a subject/topic/class the
  students keep requesting. This is still automatic generation plus verification,
  just triggered ahead of demand; it makes the next student's quiz instant.
- **Analytics** — attempts, last-7-day volume, average score, daily-challenge
  participation, and the strongest/weakest topics across the platform.

Cost controls you should know: the bank is always consulted first, only the
shortfall is generated, one generation batch is capped by `QUIZ_GENERATION_BATCH`,
identical questions are deduplicated by a fingerprint index, and each student has
a daily build allowance by plan (Free 3, Go 12, Pro 30, Plus 80).
