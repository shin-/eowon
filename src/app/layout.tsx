import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Eowon",
  description: "Break Sino-Korean words into their Hanja",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
