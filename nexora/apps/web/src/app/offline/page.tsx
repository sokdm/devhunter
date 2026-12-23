import { Button, Card } from "@/components/ui";
import { WifiOff } from "lucide-react";
export const metadata = { title: "Offline" };
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4 py-16">
      <Card className="w-full text-center">
        <WifiOff className="mx-auto text-brand-600" size={40} />
        <h1 className="mt-4 text-2xl font-extrabold">You are offline</h1>
        <p className="mt-2 text-sm text-ink-700/80 dark:text-mist-200">Nexora saved pages you have already visited. Reconnect to continue learning, and check back for new lessons.</p>
        <Button href="/" className="mt-6">Try again</Button>
      </Card>
    </main>
  );
}
