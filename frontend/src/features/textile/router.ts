import type { PageId } from "./types";

export const PAGE_PATHS: Record<PageId, string> = {
  overview: "/dashboard",
  brigadir: "/brigadir",
  orders: "/orders",
  cluster: "/cluster",
};

const PATH_TO_PAGE: Record<string, PageId> = {
  "/dashboard": "overview",
  "/brigadir": "brigadir",
  "/orders": "orders",
  "/cluster": "cluster",
};

export function resolvePageFromPath(pathname: string): PageId {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return PATH_TO_PAGE[normalized] ?? "overview";
}

export function getCanonicalPath(page: PageId): string {
  return PAGE_PATHS[page];
}
