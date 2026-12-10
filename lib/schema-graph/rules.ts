/**
 * Small schema rules with no data fetching, so they can be tested on their
 * own (vande-0612 #042).
 */

type Json = Record<string, any>;

const idsOf = (value: unknown): string[] =>
  ([] as Json[]).concat((value as Json) ?? []).map((v) => v?.["@id"]).filter(Boolean);

/**
 * Rule S17 (spec v1.4, decision 8): `about` never points at the node
 * `mainEntity` already names — /gioi-thieu, /gioi-thieu-ban-be, /affiliate,
 * /doi-tac-phan-phoi and /doi-tac-tich-hop-api had both, and validators showed
 * the node twice (vande-0612 #042).
 */
export function dropAboutEqualToMainEntity(node: Json): void {
  if (!node.about || !node.mainEntity) return;
  const main = idsOf(node.mainEntity);
  if (idsOf(node.about).some((id) => main.includes(id))) delete node.about;
}

/** The first image in an article body, as the page shows it. */
export function firstBodyImage(html: string | null | undefined): string | null {
  const src = /<img\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/i.exec(html ?? "")?.[1]?.trim();
  if (!src || src.startsWith("data:")) return null;
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith("//")) return `https:${src}`;
  return src.startsWith("/") ? `https://esim.vn${src}` : null;
}
