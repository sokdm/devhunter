import type { ReactNode } from "react";
import { PublicHeader, Footer } from "./layout";
import { Card, SectionHeading } from "./ui";

export function StaticPage({ eyebrow, title, intro, children }: { eyebrow?: string; title: string; intro?: string; children?: ReactNode }) {
  return (
    <div className="min-h-screen">
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <SectionHeading eyebrow={eyebrow} title={title} body={intro} />
        <div className="mt-10 space-y-6">{children}</div>
      </main>
      <Footer />
    </div>
  );
}
export function Prose({ title, children }: { title: string; children: ReactNode }) {
  return <Card><h3 className="text-lg font-bold">{title}</h3><div className="mt-2 space-y-3 text-sm leading-relaxed text-ink-700/85 dark:text-mist-200">{children}</div></Card>;
}
