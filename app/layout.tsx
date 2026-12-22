import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "공대 퀴즈 | 대륜고등학교",
  description: "2026 대륜제에서 만나는 공학 동아리 공대의 퀴즈",
  referrer: "no-referrer",
  icons: { icon: "/favicon.svg?v=6" }
};
export default function RootLayout({ children }: {children: React.ReactNode}) {
  return <html lang="ko"><head><link rel="stylesheet" href="/quiz.css?v=6" /></head><body>{children}</body></html>;
}



