import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bản cài trên máy: đóng gói server gọn để chạy bên trong phần mềm
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
};

export default nextConfig;
