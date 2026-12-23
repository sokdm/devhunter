# Prompt 2 — Learning ecosystem, quizzes, examinations and AI tutor

Status: **Built and verified locally. Awaiting review/approval before Prompt 3.**

## Completed

- [x] Subjects & categories: academic + programming, technology, business, entrepreneurship, languages, professional skills; admins can create subjects (`POST /subjects`, admin Subjects page)
- [x] Courses, modules, lessons, learning paths with objectives, prerequisites, server-enforced locking, completion tracking, bookmarks, history, enrollment and “continue where you stopped”
- [x] Interactive lessons: text, image, video, audio, diagram and exercise blocks (MCQ, fill-in-the-blank, matching, true/false, written, step-by-step)
- [x] Quiz engine: all question types, timed/untimed, random selection, difficulty, explanations, server-side marking only (answers are never sent to the client), autosave, attempt history, performance reports; admin question/quiz authoring and AI-draft review
- [x] Adaptive learning: **fixed, documented rules** (see below) — not claimed as ML
- [x] Daily experience: daily goals, real-activity missions, revision reminders, study statistics, learning history, consistency tracking in the dashboard
- [x] Examinations: WAEC, NECO, JAMB, SAT, general school and international categories; registration, schedules, instructions, sections, navigation, auto-save, deadline auto-submission enforced server-side, automatic marking, manual marking for written answers, results and history. All seed content is original Nexora material — no copyrighted board papers
- [x] AI text tutor: OpenRouter gateway (all calls server-side), model discovery, configurable model, SSE streaming, conversation history, context window, subject modes (general, mathematics, science, languages, programming, exam prep), explanation difficulty levels, daily usage limits with 429-style guard, AI usage indicators
- [x] Voice tutor: Tessa uses OpenRouter for the tutor model, ElevenLabs conversational TTS, and ElevenLabs Scribe speech transcription. Local microphone level detection segments turns; new student speech aborts her current reply and playback. This remains a browser-mediated turn-taking workflow, not a full-duplex realtime audio model.
- [x] AI quiz generation: drafts only, validated server-side, saved as `status: draft` and requiring instructor/admin approval before publication
- [x] Learning analytics: subject performance, quiz accuracy, study time, completed lessons, improvement (second half vs first half), weak/strong topics, examination results
- [x] Notifications: daily goals, incomplete lessons, new courses, examination schedules, examination results, revision, AI updates — with per-type preferences. Web push remains for a later release
- [x] Admin tools: subjects, question review queue, quiz/question management, examination creation
- [x] Tests: server-side marking (including tamper resistance), shuffle, prerequisite locking, adaptive rules, subject aggregation — 14/14 API tests pass; shared/API/web/admin builds and typechecks pass

## Adaptive recommendation logic (actual rules)

Implemented in `@nexora/shared` `buildAdaptiveRecommendations`:

1. Topic with ≥ 2 attempts and accuracy < 50% → **revision** (easier explanations, retry).
2. Topic with ≥ 2 attempts and accuracy 50–79% → **practice** at medium difficulty.
3. Topic with ≥ 3 attempts and accuracy ≥ 85% → **challenge** at hard difficulty.
4. No qualifying topics → **continue** the next available lesson.
5. No history at all → start a course.

## Outstanding / later prompts

- XP/streak completion and reward economics (Prompt 4)
- Live community chat, study groups, friends (Prompt 3)
- Web Push delivery (VAPID) and FCM (later)
- Voice: local microphone capture and silence detection need browser microphone permission; speech transcription, tutor reasoning, and generated speech use OpenRouter.
- Lesson media uploads via Cloudinary (503 until configured)
- Full tournament brackets and rewards (Prompt 4/5)

## Known limitations

- No MongoDB or OpenRouter key in this sandbox: endpoints were verified by build + unit tests, not live DB/AI smoke tests. Run `npm run seed -w @nexora/api` (new seed adds subjects, modules, lessons, original questions, a published quiz and exam categories), then exercise the flows with `OPENROUTER_API_KEY` set for tutor features.
- Exam creation in the admin UI starts from an empty Section A; attaching question IDs uses the API (`POST /exams` with `sections[].questionIds`).
