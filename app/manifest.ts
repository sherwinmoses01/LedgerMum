import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LedgerMum",
    short_name: "LedgerMum",
    description: "A calm daily, monthly, and yearly money planner for a single working mother.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf8f4",
    theme_color: "#1b5e4a",
    orientation: "portrait",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
