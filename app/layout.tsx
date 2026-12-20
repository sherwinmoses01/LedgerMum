import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/Providers";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "LedgerMum — Calm daily money plan",
  description:
    "Mobile-first spending planner built for a single working mother. Safe-to-spend daily, monthly, and yearly numbers calculated in code.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "LedgerMum",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#faf8f4",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="antialiased">
        <Providers>
          <div className="mx-auto min-h-dvh w-full max-w-[480px] bg-[#faf8f4] shadow-[0_0_40px_rgba(23,33,28,0.06)]">
            {children}
          </div>
        </Providers>
      </body>
    </html>
  );
}
