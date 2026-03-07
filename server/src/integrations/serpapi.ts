/**
 * SerpApi client for SERP research.
 * Used by Strategist (keyword research), Writer (competitor analysis), Editor (fact verification).
 */

const SERPAPI_URL = "https://serpapi.com/search.json";

export interface SerpApiConfig {
  apiKey: string;
}

export async function searchSerp(
  config: SerpApiConfig,
  query: string,
  options: { num?: number; gl?: string; hl?: string } = {}
): Promise<unknown> {
  const params = new URLSearchParams({
    q: query,
    api_key: config.apiKey,
    engine: "google",
    num: String(options.num || 10),
    gl: options.gl || "us",
    hl: options.hl || "en",
  });

  const res = await fetch(`${SERPAPI_URL}?${params}`);
  if (!res.ok) {
    throw new Error(`SerpApi error: ${res.status} ${await res.text()}`);
  }

  return res.json();
}

export async function searchGoogleTrends(
  config: SerpApiConfig,
  keyword: string
): Promise<unknown> {
  const params = new URLSearchParams({
    q: keyword,
    api_key: config.apiKey,
    engine: "google_trends",
    data_type: "TIMESERIES",
  });

  const res = await fetch(`${SERPAPI_URL}?${params}`);
  if (!res.ok) {
    throw new Error(`SerpApi trends error: ${res.status}`);
  }

  return res.json();
}
