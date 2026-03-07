/**
 * Integration registry.
 * Loads site secrets and provides configured integration clients.
 */

import { eq, and } from "drizzle-orm";
import { siteSecrets, type Db } from "@sem-agency/db";

export async function getSiteSecret(
  db: Db,
  siteId: string,
  key: string
): Promise<string | null> {
  const secret = db
    .select()
    .from(siteSecrets)
    .where(and(eq(siteSecrets.siteId, siteId), eq(siteSecrets.key, key)))
    .get();
  return secret?.value || null;
}

export async function getSiteSecrets(
  db: Db,
  siteId: string
): Promise<Record<string, string>> {
  const secrets = db
    .select()
    .from(siteSecrets)
    .where(eq(siteSecrets.siteId, siteId))
    .all();

  const map: Record<string, string> = {};
  for (const s of secrets) {
    map[s.key] = s.value;
  }
  return map;
}

export { ahrefsTools, callAhrefsMcp } from "./ahrefs.js";
export { searchSerp, searchGoogleTrends } from "./serpapi.js";
export { runPageSpeed } from "./pagespeed.js";
