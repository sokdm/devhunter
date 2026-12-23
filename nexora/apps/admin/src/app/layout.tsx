import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: { default: "Nexora Admin", template: "%s · Nexora Admin" }, description: "Nexora administration console (admin roles only)." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
