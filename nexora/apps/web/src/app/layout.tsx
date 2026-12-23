import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import InstallPrompt from "@/components/InstallPrompt";

export const metadata: Metadata = {
  title: { default: "Nexora — Learn together. Compete globally.", template: "%s · Nexora" },
  description: "Nexora is a global learning, competition and student community platform. Interactive lessons, AI tutoring, quizzes, tournaments and a worldwide student community.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Nexora" },
  icons: { icon: "/logo.png", apple: "/apple-touch-icon.png" },
  openGraph: { title: "Nexora", description: "Learn together. Compete globally.", images: ["/logo.png"] },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#0b0a1a" }, { media: "(prefers-color-scheme: light)", color: "#ffffff" }], width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>
        <ThemeProvider>{children}<InstallPrompt /></ThemeProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator && location.protocol.startsWith('http')){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}))}`,
          }}
        />
      </body>
    </html>
  );
}
