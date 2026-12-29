import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://qubitforge.vercel.app";
  const routes = [
    "",
    "/explorer",
    "/explorer/compare",
    "/solvers",
    "/security",
    "/simulator",
    "/research",
    "/history",
    "/settings",
  ];
  return routes.map((route) => ({
    url: `${base}${route}`,
    changeFrequency: route === "" || route === "/explorer" ? "hourly" : "daily",
    priority: route === "" ? 1 : 0.8,
  }));
}
