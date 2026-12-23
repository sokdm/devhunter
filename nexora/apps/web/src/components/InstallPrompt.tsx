"use client";
import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

export default function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    const handler = (e: Event) => { e.preventDefault(); setDeferred(e as BeforeInstallPromptEvent); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  if (!deferred || dismissed) return null;
  return (
    <div className="fixed bottom-20 left-4 right-4 z-40 flex items-center gap-3 rounded-xl3 border border-mist-200 bg-white p-4 shadow-lift dark:border-ink-700 dark:bg-ink-900 md:bottom-6 md:left-6 md:right-auto md:max-w-sm" role="dialog" aria-label="Install Nexora">
      <img src="/logo.png" alt="" width={40} height={40} className="rounded-lg" />
      <div className="flex-1">
        <p className="font-semibold">Install Nexora</p>
        <p className="text-xs text-ink-700/80 dark:text-mist-200">Add it to your home screen for faster access. This is a web app install — not an App Store release.</p>
      </div>
      <button onClick={async () => { await deferred.prompt(); setDismissed(true); }} className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-3 py-2 text-sm font-semibold text-white"><Download size={15} /> Install</button>
      <button onClick={() => setDismissed(true)} aria-label="Dismiss install prompt"><X size={17} /></button>
    </div>
  );
}
