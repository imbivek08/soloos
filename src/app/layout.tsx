import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SoloOS — Build, capture, create",
  description: "Your operating system for solo building and creating in public."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
