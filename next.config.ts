import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    localPatterns: [
      {
        pathname: "/logo/Arus.png",
        search: "?v=20260827-2",
      },
    ],
  },
  outputFileTracingIncludes: {
    "/*": ["./templates/personal-budgeting-template.xlsx"],
  },
};

export default nextConfig;
