import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { StoreProvider } from "@/components/providers/StoreProvider";
import { AppShell } from "@/components/layout/AppShell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://qubitforge.vercel.app"),
  title: "QubitForge — QMS PoUW & Finality Terminal",
  description:
    "Developer and research terminal for QMS Network Casimir PoUW blocks, EIP-4895 rewards, hybrid post-quantum finality, and client-side QUBO analysis.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased bg-surface-canvas text-ink">
        <PreferencesProvider>
          <StoreProvider>
            <AppShell>{children}</AppShell>
          </StoreProvider>
        </PreferencesProvider>
      </body>
    </html>
  );
}
