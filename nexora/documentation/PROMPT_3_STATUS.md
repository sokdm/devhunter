# Prompt 3 — Global Student Community: Status

Status: **Implemented, built and unit-tested. Not yet live-smoke-tested against
MongoDB** (no MongoDB available in the sandbox). Run `npm run seed -w @nexora/api`
against a real database to seed the 12 channels, then exercise the API and web
pages end to end.

## What was built

### World chat (Socket.IO, persisted in MongoDB)
- `apps/api/src/services/realtime.ts` — authenticated socket handshake (JWT from
  `auth.token`, `Authorization` header, or the `nexora_access` cookie), room
  authorization on every join (`channel:join`, `group:join`), `chat:send` that
  persists through `chatService`, presence tracking, disconnect cleanup.
- `apps/api/src/services/chatService.ts` — channels (list/create/edit/moderators),
  messages with replies, reactions, polls (one vote per user), pinned messages,
  delete, history pagination (`before` cursor), message/resource posts.
- HTTP mirrors in `apps/api/src/routes/community.ts` (`/community/channels`,
  `/community/groups/:id/messages`, polls, reactions, pins).
- Anti-abuse in the send path: mute/restriction checks, per-user rate limit,
  spam burst detection, and `screenContent` (rule-based: flagged phrases,
  excessive links, all-caps/shout text, repeated characters).

### Channels
- 12 seeded channels (`INITIAL_CHANNELS` in `packages/shared/src/community.ts`),
  idempotent by slug in `seed.ts`. Admins/moderators (`chat:moderate`) create,
  edit, archive channels and manage per-channel moderators and rules.

### Friends
- `apps/api/src/services/friendsService.ts` — send/accept/reject/cancel, remove,
  friends list, mutual friends (hidden when `showFriends` is off), notifications
  for requests/acceptance. Canonical `pairKey` prevents duplicates; reverse
  requests auto-accept; rejected requests can be re-sent. No private messages
  of any kind — enforced by a static test that scans route definitions.

### Groups
- `apps/api/src/services/groupsService.ts` — create (slug, category, subject,
  visibility, join policy, rules), join/request/invite flows via `canJoinGroup`,
  owner/moderator permissions via `canManageGroup`, roles, remove/leave/archive,
  group chat, group quizzes (moderators/owners only; live battles are Prompt 4).
- Public groups are discoverable; private groups are invitation-only and their
  member lists/chat are hidden from non-members.

### Discovery & social profiles
- `apps/api/src/services/discoveryService.ts` — discover by subject, interest,
  country, level; social profile with XP/level/streak, friends count, visible
  groups, message count. Email, phone and precise location are never exposed;
  country/interests honour privacy flags.

### Presence
- `apps/api/src/services/presenceService.ts` — online/away/offline with
  `lastSeenAt`; realtime `presence:changed` broadcasts; `showPresence` hides
  presence from others. `GET /presence/bulk`, `GET /presence/groups/:id`.

### Notifications
- New types: `friend_request`, `friend_accepted`, `group_invite`,
  `group_join_request`, `group_membership`, `mention`, `reply`, `reaction`,
  `moderator_announcement`, `community_update` — all preference-gated
  (`friendRequests`, `groupActivity`, `repliesAndReactions`, `announcements`)
  and surfaced as toggles on `/notifications`.

### Moderation & safety
- `apps/api/src/services/moderationService.ts` — real reports (duplicate-open
  guard), blocks (bidirectional visibility cut), mutes, warnings, temporary
  restrictions (`restrictedUntil`), suspensions, appeals (accepting an appeal
  clears restriction/mutes), and a full audit log of every moderation action.
- Moderator queue UI at `/moderation`; report/block actions in chat and profiles.

## Web
- `/community` hub, `/community/chat/[id]` (realtime `ChatRoom`), `/friends`,
  `/groups` + `/groups/[id]` (chat/members/manage tabs), `/discover`,
  `/students/[id]`, `/moderation`, Community sidebar section.
- `apps/web/src/lib/community.ts` — typed API client + `socket.io-client`
  singleton with cookie auth.

## Tests
- `apps/api/tests/community.test.ts` (12 tests): 12 seed channels, screening,
  spam burst, pair-key uniqueness, group permission matrix, join-policy matrix,
  schema validation, community notification prefs, and the no-DM static scan.
- Full suite: API 26/26 passed; root build, typecheck and tests pass.

## Known limitations
- No live MongoDB in the sandbox, so socket delivery, persistence and
  moderation flows were verified by builds/types/tests, not a live database.
- Group "file/learning-resource sharing" ships as validated resource links
  (`kind`/`url`) in chat; file upload storage remains with the media service.
- Live quiz battles and tournaments are Prompt 4 (group quizzes here are
  creation + participation via the existing quiz engine).
