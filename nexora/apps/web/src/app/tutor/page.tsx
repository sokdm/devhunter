"use client";

import "katex/dist/katex.min.css";
import { AppShell } from "@/components/layout";
import { TutorChat } from "@/components/tutor/chat";

/**
 * The AI Tutor page now hosts the Adaptive Interactive Learning Engine. Auth,
 * navigation, theme, usage tracking and the OpenRouter integration are all
 * unchanged — only the conversation surface and lesson rendering are new.
 */
export default function TutorPage() {
  return (
    <AppShell>
      <TutorChat />
    </AppShell>
  );
}
