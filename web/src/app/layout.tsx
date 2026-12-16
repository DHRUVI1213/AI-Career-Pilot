import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI CareerPilot | Your next role starts here",
  description: "Your AI-powered career workspace for resumes, interviews, learning and applications."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
