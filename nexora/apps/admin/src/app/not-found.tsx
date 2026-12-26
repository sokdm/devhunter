import Link from "next/link";
import { Compass } from "lucide-react";

export default function AdminNotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-950 text-brand-300"><Compass size={22} /></span>
      <h1 className="mt-4 text-xl font-extrabold text-white">No such admin page</h1>
      <p className="mt-1.5 text-sm text-white/60">The section may have moved. Use the menu to pick a destination.</p>
      <Link href="/" className="mt-5 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Back to dashboard</Link>
    </main>
  );
}
