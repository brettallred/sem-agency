/**
 * Ahrefs Remote MCP client.
 * Agents call this via the heartbeat's tool allowlist.
 * Requires AHREFS_MCP_KEY in site secrets.
 */

const AHREFS_MCP_URL = "https://api.ahrefs.com/mcp/mcp";

export interface AhrefsConfig {
  apiKey: string;
}

export async function callAhrefsMcp(
  config: AhrefsConfig,
  toolName: string,
  args: Record<string, unknown>
): Promise<unknown> {
  const res = await fetch(AHREFS_MCP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "tools/call",
      params: { name: toolName, arguments: args },
      id: Date.now(),
    }),
  });

  if (!res.ok) {
    throw new Error(`Ahrefs MCP error: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  if (data.error) {
    throw new Error(`Ahrefs MCP error: ${data.error.message}`);
  }

  return data.result;
}

/**
 * Common Ahrefs operations used by agents.
 */
export const ahrefsTools = {
  getOrganicKeywords: (config: AhrefsConfig, domain: string, limit = 50) =>
    callAhrefsMcp(config, "site_explorer_organic_keywords", {
      target: domain,
      limit,
      country: "us",
    }),

  getDomainRating: (config: AhrefsConfig, domain: string) =>
    callAhrefsMcp(config, "site_explorer_overview", {
      target: domain,
    }),

  getBacklinks: (config: AhrefsConfig, domain: string, limit = 50) =>
    callAhrefsMcp(config, "site_explorer_backlinks", {
      target: domain,
      limit,
    }),

  getReferringDomains: (config: AhrefsConfig, domain: string, limit = 50) =>
    callAhrefsMcp(config, "site_explorer_referring_domains", {
      target: domain,
      limit,
    }),

  getKeywordDifficulty: (config: AhrefsConfig, keyword: string) =>
    callAhrefsMcp(config, "keywords_explorer_overview", {
      keywords: [keyword],
      country: "us",
    }),

  getSiteAudit: (config: AhrefsConfig, domain: string) =>
    callAhrefsMcp(config, "site_audit_overview", {
      target: domain,
    }),
};
