import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Đăng bài Google Maps",
  description: "Đăng bài lên Google Business Profile cho nhiều địa điểm",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
