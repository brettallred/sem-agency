/**
 * Google PageSpeed Insights API client.
 * Used by Technical SEO agent for Core Web Vitals checks.
 */

const PSI_URL = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

export interface PageSpeedConfig {
  apiKey: string;
}

export interface PageSpeedResult {
  url: string;
  performanceScore: number;
  lcp: number;
  fid: number;
  cls: number;
  ttfb: number;
  fcp: number;
}

export async function runPageSpeed(
  config: PageSpeedConfig,
  url: string,
  strategy: "mobile" | "desktop" = "mobile"
): Promise<PageSpeedResult> {
  const params = new URLSearchParams({
    url,
    key: config.apiKey,
    strategy,
    category: "performance",
  });

  const res = await fetch(`${PSI_URL}?${params}`);
  if (!res.ok) {
    throw new Error(`PageSpeed error: ${res.status} ${await res.text()}`);
  }

  const data: any = await res.json();
  const lighthouse = data.lighthouseResult;
  const audits = lighthouse?.audits || {};

  return {
    url,
    performanceScore: Math.round((lighthouse?.categories?.performance?.score || 0) * 100),
    lcp: audits["largest-contentful-paint"]?.numericValue || 0,
    fid: audits["max-potential-fid"]?.numericValue || 0,
    cls: audits["cumulative-layout-shift"]?.numericValue || 0,
    ttfb: audits["server-response-time"]?.numericValue || 0,
    fcp: audits["first-contentful-paint"]?.numericValue || 0,
  };
}
