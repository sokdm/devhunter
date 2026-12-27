# Adaptive Interactive Learning Engine (AILE)

The AILE turns the existing AI Tutor (`/tutor`) into a visual teaching environment. It is **not** a second application: it reuses the existing tutor conversations, OpenRouter integration, authentication, database user model, design system and navigation.

- Content contract: `packages/shared/src/aile.ts` (versioned Zod schema, parser, entitlement filter, public-view sanitiser, server-side marking)
- Plans/entitlements: `packages/shared/src/plans.ts` (Free / Go / Pro / Plus — limits only, **no prices**)
- API: `apps/api/src/routes/aile.ts`, `apps/api/src/services/aileService.ts`, `apps/api/src/services/entitlementService.ts`, `apps/api/src/models/LearningEngine.ts`
- UI: `apps/web/src/components/tutor/*`, page `apps/web/src/app/tutor/page.tsx`

## 1. The content contract (never HTML/JS)

The model is instructed to return **one JSON object**:

```json
{
  "schemaVersion": 1,
  "title": "Photosynthesis",
  "subject": "Biology",
  "level": "standard",
  "intro": "How plants make food",
  "blocks": [{ "type": "paragraph", "text": "…" }],
  "followUps": ["Why is chlorophyll green?"]
}
```

Supported block types:

| Group | Types |
|---|---|
| Text | `heading`, `paragraph`, `text`, `definition`, `key_point`, `example`, `warning`, `tip`, `summary` |
| Maths | `formula` (KaTeX, variables, steps) |
| Media | `image` (alt/caption/optional https URL), `diagram`, `interactive_diagram`, `chart` |
| Layout | `comparison`, `steps`, `accordion`, `tabs` |
| Interactive | `simulation`, `quiz`, `flashcards` |

Every field has a Zod constraint: string lengths, list sizes, unique diagram node ids, edges that reference known nodes, chart series of equal length, quiz answers that exist, simulation ranges where `min < max` and `value ∈ [min, max]`, ≤ 40 blocks, ≤ 60 000 characters, ≤ 8 quiz questions.

The parser (`parseLessonSpec`) never throws:

1. extracts the first balanced JSON object (fenced or not);
2. validates against the schema;
3. trims to the plan's block budget;
4. on any failure returns `{ ok: false, fallbackUsed: true, lesson }` where `lesson` is a single readable `paragraph` block — the student still gets an answer.

`AILE_SCHEMA_VERSION = 1` is stored on every lesson. New block types can be added without breaking stored lessons; unknown types are dropped at parse time.

## 2. Answer protection and server-side marking

Quizzes are generated with answers (`answerIndex`, `accepted`, `pairs`, `items`, `modelAnswer`, `explanation`). Those fields **never** reach the browser:

- `toClientLesson()` runs `filterBlocksForPlan()` then replaces each quiz block with a public view — `publicQuiz` — in which answers are removed, matching right-hand options are deterministically shuffled, and ordering items begin shuffled (never in the correct order).
- `POST /tutor/lessons/:id/quiz` marks answers on the server (`gradeQuiz`) against the stored lesson, returns per-question correctness, the correct answer and explanation, and records an attempt.
- Short answers without keywords are returned as `correct: null` (manual review) instead of guessed.
- Retries create a new `TutorLessonAttempt`; best score is kept on the lesson.

## 3. Streaming

- `POST /tutor/lessons/stream` (SSE) emits `stage` events (`planning → drafting → validating`) followed by exactly one validated `lesson` payload. Raw model JSON is never streamed to the renderer.
- The classic conversational stream `POST /tutor/messages/stream` is unchanged and is used for voice turns, quick chat and as an automatic fallback when structured generation fails.
- Generation is aborted after 60 s; client disconnects abort the upstream request.

## 4. Rendering

`LessonView` dispatches every block to a dedicated component. Each block is wrapped in an error boundary with a text fallback, so one malformed block can never blank a lesson.

- **Safety:** `react-markdown` without `rehype-raw` (HTML is escaped, never injected), KaTeX with `trust: false` (no `\href`, `\includegraphics`), no `dangerouslySetInnerHTML` except the KaTeX render, no AI-supplied SVG/Mermaid.
- **Diagrams:** rendered from validated nodes/edges — an SVG map on tablet/desktop and readable node cards + connection list on phones. No Mermaid parser or arbitrary markup.
- **Charts:** Recharts, lazy-loaded with `next/dynamic` (`ssr: false`) plus an `sr-only` data table.
- **Simulations:** seven deterministic simulations (projectile motion, quadratic plotter, Ohm's law, ideal gas, pendulum, population growth, balance scale) with clamped sliders, live readouts and reset.
- **Interactivity:** tabs (arrow-key navigation), accordions (`aria-expanded`), step-by-step lessons with progress, clickable diagram hotspots with an `aria-live` detail panel, flashcards with reviewed-count tracking, and quizzes with hints, progress, feedback, retry and final result.
- **Images:** lazy-loaded with a loading skeleton; if the platform has no URL, an SVG fallback illustration shows the alt text and description. Image URLs are never invented by the model and only `https` URLs are accepted.
- **Dark mode / mobile:** all semantic colours have dark variants (blue information, emerald key ideas/correct, amber tips, red warnings, violet advanced) and layouts collapse to single-column cards on phones.

## 5. Tutor experience

- ChatGPT-style chat surface: conversation rail (chats + saved lessons), full-height thread, sticky composer, attach / voice / send / stop controls, per-answer "Listen" (TTS) and "Open lesson".
- Quick actions that complement (never block) the composer: explain more simply, another example, show visually, test my knowledge, summarise, next topic.
- Learning controls live in a compact drawer: explanation depth, learning level, tutor mode, subject, visual lessons, practice mode, read aloud, model selection.
- Follow-up context works because the assistant message stores the lesson's `plainText` in the existing `TutorMessage` history; follow-ups reuse the same conversation and the model receives the previous lesson text.
- Voice: `MediaRecorder` → `POST /tutor/transcribe` → the same lesson pipeline; answers can be read back through `POST /tutor/speech`.
- Uploads (Go+): text/markdown/CSV/JSON are sanitised and passed as context; PNG/JPEG/WebP are magic-byte checked and sent to vision-capable models.

## 6. Plans, limits and enforcement

`packages/shared/src/plans.ts` is the single source of truth. No prices are defined; plan changes are made by an administrator (`PATCH /admin/users/:id/plan`, audited).

| | Free | Go | Pro | Plus |
|---|---|---|---|---|
| AI messages/day | 20 | 100 | 300 | 600 |
| Visual lessons/day | 3 | 30 | 100 | 250 |
| Quiz submissions/day | 2 | 20 | 60 | 150 |
| Blocks per lesson | 12 | 32 | 40 | 40 |
| History | 3 days | 30 days | 180 days | all |
| Uploads | — | 5 MB | 10 MB | 15 MB |
| Interactive blocks / diagrams / charts / simulations / flashcards | — | ✓ | ✓ | ✓ |
| Quiz types | MCQ, true/false | all | all | all |
| Manual model selection | — | ✓ | ✓ | ✓ |
| Premium models | — | — | ✓ | ✓ |

Enforcement (all server-side):

- `consumeDailyAllowance()` atomically increments then rolls back on overflow (AI messages, visual lessons, quiz submissions).
- `assertPlanFeature()` gates simulations, charts, flashcards, uploads, bookmarks, saved-lesson history and more.
- `filterBlocksForPlan()` decides which generated blocks are ever serialised to the client.
- `assertTutorModelAllowed()` / `modelSelectionDenial()` block manual and premium model choices by plan.
- Free AI messages keep honouring `AI_DAILY_LIMIT` as an operational ceiling.
- The web UI mirrors entitlements, but hiding a button is never the enforcement.

## 7. Learning history

`TutorLesson`, `TutorLessonAttempt` and `TutorDailyCounter` are new collections; activity is also recorded through the existing `LearningEvent` (so analytics/streaks continue to work). A passing quiz calls the existing `awardXp` (`source: "quiz"`, exactly-once `sourceRef`) and `recordActivity` for streaks. All queries are scoped by `user`; a lesson or attempt id from another account returns 404.

## 8. Tests

- API (`apps/api/tests/aile.test.ts`): schema acceptance/rejection, JSON extraction, oversized responses, block budgets, HTML injection, answer stripping, deterministic shuffles, marking of all seven question types, partial matching, manual-review short answers, entitlement filtering, plan gates, usage boundaries, model restrictions, prompt contents, attachment sniffing.
- Web (`apps/web/tests/*.test.tsx`): every rendered block family, semantic colour classes, markdown/KaTeX safety, image fallback, diagram + interactive hotspot behaviour, steps, accordion, tabs, flashcards, simulation controls/reset, simulation maths, quiz submission/feedback/retry/error states.
- Run: `npm test` (builds the shared package, then API and web suites).

## 9. Known limitations

- **AI illustration generation** is wired to an image model through OpenRouter
  (`modalities: ["image","text"]`, model `GEMINI_IMAGE_MODEL`), so the same
  `OPENROUTER_API_KEY` covers text, voice and pictures; a direct Gemini key is
  only a fallback. The API uploads the returned bytes to Cloudinary and stores
  the resulting `https` URL in the `image` block. When no key, no Cloudinary
  account or a refused prompt stops the drawing, the described SVG fallback is
  shown instead — a model still never invents a URL.
- **PDF/DOCX uploads** are rejected (no parser); text/markdown/CSV/JSON and images are supported.
- **Billing**: there is no checkout; plan assignment is administrative until a billing provider is connected. No prices are stored in this repository.
- Narration uses the existing OpenRouter TTS endpoint and is capped at 900 characters per request.
