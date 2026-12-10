import type { Metadata } from "next";
import { MotionConfig } from "framer-motion";
import { AuthProvider } from "@/components/AuthProvider";
import { AuroraBackground } from "@/components/AuroraBackground";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Findora AI — Autonomous Lost & Found Intelligence",
  description:
    "AI-powered Lost & Found platform with multimodal matching, ownership challenge verification, and QR/PIN recovery.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        <MotionConfig reducedMotion="user">
          <AuthProvider>
            <AuroraBackground />
            <Navbar />
            <main className="relative z-10 pt-20">{children}</main>
          </AuthProvider>
        </MotionConfig>
      </body>
    </html>
  );
}
