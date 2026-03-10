#!/usr/bin/env npx tsx
/**
 * Configure the Earth Connection Community site with content policy,
 * publishing instructions, competitors, and topic clusters.
 *
 * Usage:
 *   SITE_ID=xxx npx tsx scripts/setup-ecc-site.ts
 *
 * Run this BEFORE the migration script.
 */

const SITE_ID = process.env.SITE_ID;
const API_URL = process.env.API_URL || "http://localhost:3100";

if (!SITE_ID) {
  console.error("ERROR: SITE_ID environment variable is required");
  console.error("       Get it from: GET http://localhost:3100/api/sites");
  process.exit(1);
}

const contentPolicy = `# Earth Connection Community — Content Policy

## RFRA Compliance (Mandatory Language Rules)

This is a 501(c)(3) religious organization operating under RFRA protections.

### Always use:
- "sacrament" or "sacred medicine" (not "drug" or "substance" when referring to Ayahuasca)
- "spiritual growth," "spiritual healing," "spiritual path," "spiritual renewal"
- "sacred ceremony" or "ceremony" (not "session," "treatment," or "experience")
- "ministerial screening" or "contraindication screening" (not "medical review" or "medical clearance")
- "spiritually-grounded support team" (not "trauma-informed" or "clinical")
- "spiritual counsel" or "spiritual guidance" (not "coaching," "therapy," "somatic support")
- "screening coordinator" (not "medical lead")
- "facilitator" or "ceremony facilitator" (not "minister" when referring to ceremony leaders)
- "participants" or "guests" (not "patients" or "clients")
- "Earth Connection Community" or "ECC" as the organization name

### Never use or imply:
- That ECC provides medical treatment, medical advice, psychotherapy, or mental health services
- That ECC instructs, advises, or encourages anyone to stop taking prescribed medications
- Clinical/therapeutic framing: "trauma-informed," "somatic," "transformational coaching," "embodiment," "mental health treatment"
- Marketing language that appeals to secular/non-religious users seeking only therapeutic benefit
- "Medical review," "medical pre-screening," "medical clearance," or "medical lead"
- Other church names or organization names in place of "Earth Connection Community" / "ECC"
- Fabricated quotes or testimonials — only real, verifiable quotes are permitted
- Promotions, recommendations, or links to other ayahuasca churches or organizations

### Key Content Principles:
1. **Spiritual purpose prerequisite**: Participation requires sincere affirmation of spiritual purpose. This must be stated on retreats and registration pages.
2. **Healing = spiritual process**: "Healing" refers to restoration of one's relationship with the divine, the natural world, and one's own spirit — not medical treatment.
3. **Medication disclaimers**: Any mention of medication contraindications must include: (a) the contraindication is stated as a known fact, (b) decisions to stop medications must be made with the participant's own medical provider, (c) ECC does not instruct anyone to stop medications.
4. **Screening is ministerial**: The intake/screening process is a ministerial process to assess spiritual alignment and reduce contraindication risk — not medical clearance.

## Content Sensitivity Rules

Flag in every brief:
- **Medical claims**: Never claim ayahuasca "cures" anything. Use "many participants report," "research suggests," "traditional use includes." Always recommend consulting a healthcare provider.
- **Contraindications**: Safety content MUST mention SSRI/MAOI interactions, heart conditions, psychological contraindications.
- **Legal context**: Note legal status. Do not encourage illegal activity.
- **Cultural respect**: Honor indigenous roots (Shipibo, Quechua). Not a "product."
- **Vulnerable audiences**: Be compassionate and responsible, never exploitative.

## Image Generation — Brand Style Guidelines

**Preferred subjects (VARY the landscape — do NOT default to forests):**
- Desert and canyon landscapes: red rock formations, mesas, sand dunes, arroyos, desert valleys at golden hour
- Arid botanical imagery: cacti, succulents, agave, desert wildflowers, sagebrush, dried grasses
- Southwestern sacred spaces: fire circles in open desert, canyon alcoves, stone formations
- Water in arid landscapes: desert oases, river canyons, hot springs, still desert pools reflecting sky
- Night skies: starscapes over desert, Milky Way, moonlit landscapes
- Mountain landscapes: high desert plateaus, volcanic terrain, alpine meadows
- Nature details: cracked earth, desert textures, sun-bleached wood, weathered stone
- Visionary art: intricate, detailed spiritual artwork — sacred geometry, cosmic patterns

**IMPORTANT — Landscape diversity rule:** Rotate across desert, canyon, mountain, water, night sky, and botanical subjects. Only use dense forest/jungle imagery when the content specifically calls for it (e.g., articles about Amazonian traditions).

**Color palette:**
- Warm earth tones: terracotta, sandstone, ochre, burnt sienna (#9C4A1A range)
- Golden warm light, amber tones (#D8A657 range)
- Desert sage and muted greens (#2D6A4F range) — not saturated jungle green
- Warm neutral backgrounds, sand tones (#F2EBE3 range)
- Sunset/sunrise colors: coral, peach, dusty rose, burnt orange

**Style:** Editorial nature photography aesthetic. Warm, inviting, grounded. Rich colors with natural saturation. Golden hour or soft diffused lighting preferred.

**Never generate:**
- The sacrament itself (ayahuasca brew, cups, preparation)
- People's faces or identifiable individuals
- People in ceremony (privacy and sensitivity)
- Interior ceremony rooms, malocas, or ritual spaces
- Psychedelic, trippy, or kaleidoscopic visuals
- Clinical or medical imagery
- Generic stock photo aesthetics
- Text overlays or watermarks
`;

const publishingInstructions = `# Publishing Instructions — earthconnection.org

## Blog API (for blog_post, guide, pillar_page, resource_page)

### Authentication
Every request requires these headers:
\`\`\`
Authorization: Bearer {BLOG_API_SECRET}
CF-Access-Client-Id: {CF_ACCESS_CLIENT_ID}
CF-Access-Client-Secret: {CF_ACCESS_CLIENT_SECRET}
\`\`\`

### Create Article
\`\`\`bash
curl -X POST https://earthconnection.org/api/articles \\
  -H 'Content-Type: application/json' \\
  -H 'Authorization: Bearer {BLOG_API_SECRET}' \\
  -H 'CF-Access-Client-Id: {CF_ACCESS_CLIENT_ID}' \\
  -H 'CF-Access-Client-Secret: {CF_ACCESS_CLIENT_SECRET}' \\
  -d '{
    "slug": "article-slug",
    "title": "Article Title",
    "meta_description": "150-160 char description",
    "content_html": "<html>Article content in HTML</html>",
    "status": "draft",
    "topic_cluster": "ayahuasca-ceremony",
    "content_type": "blog_post"
  }'
\`\`\`

### Content Type → URL Pattern
- \`blog_post\` → \`/blog/{slug}/\`
- \`guide\` → \`/guides/{slug}/\`
- \`pillar_page\` → \`/learn/{slug}/\`
- \`resource_page\` → \`/resources/{slug}/\`

### Publishing Flow
1. Agent creates article as \`status: draft\` via Blog API
2. CMO reviews at \`https://earthconnection.org/admin/\` (Cloudflare Access protected)
3. CMO publishes via the TipTap editor, which changes status to \`published\`

### Pre-Publish: Link Validation
Before publishing, validate all internal links resolve correctly. Replace any \`#\` placeholder links with actual published URLs.

### Landing Pages (via Git, NOT Blog API)
\`landing_page\` content type is published by creating \`.njk\` files, committing to a branch, and opening a PR.
The marketing site uses Eleventy (11ty) v3 + Nunjucks + Tailwind CSS v3, deployed via Cloudflare Pages.
`;

const competitors = [
  "rythmia.life",
  "oneheart.net",
  "templeofthewayoflight.org",
];

const topicClusters = [
  "Ayahuasca Education",
  "Safety & Preparation",
  "Healing & Transformation",
  "Retreat Experience",
  "Plant Medicine Landscape",
  "Integration",
  "Sacred Traditions",
  "Community & Practice",
];

async function main() {
  console.log("Configuring ECC site...\n");

  const res = await fetch(`${API_URL}/api/sites/${SITE_ID}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      status: "active",
      contentPolicy,
      publishingInstructions,
      competitors,
      topicClusters,
      targetProposedBriefs: 5,
    }),
  });

  if (!res.ok) {
    console.error(`Failed: ${res.status} ${await res.text()}`);
    process.exit(1);
  }

  const data = await res.json();
  console.log(`✓ Site "${(data as any).data?.name}" configured successfully`);
  console.log(`  - Content policy: ${contentPolicy.length} chars`);
  console.log(`  - Publishing instructions: ${publishingInstructions.length} chars`);
  console.log(`  - Competitors: ${competitors.join(", ")}`);
  console.log(`  - Topic clusters: ${topicClusters.length}`);
  console.log(`  - Status: active`);
  console.log(`  - Target proposed briefs: 5`);
}

main().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});
