#!/usr/bin/env npx tsx
/**
 * Add the image_generator agent to existing sites that don't have one.
 *
 * Usage: npx tsx scripts/add-image-generator-agent.ts
 */

const API_URL = process.env.API_URL || "http://localhost:3100";

async function main() {
  const sitesRes = await fetch(`${API_URL}/api/sites`);
  const { data: sites } = (await sitesRes.json()) as any;

  for (const site of sites) {
    const res = await fetch(`${API_URL}/api/sites/${site.id}/agents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "image_generator",
        name: "Image Generator",
        model: "sonnet",
      }),
    });
    const { data } = (await res.json()) as any;
    console.log(`✓ ${site.domain}: image_generator agent ${res.status === 201 ? "created" : "exists"} (${data?.id})`);
  }
}

main().catch(console.error);
