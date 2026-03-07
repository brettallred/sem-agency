import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { sitesApi } from "../api/sites";
import { Save, Globe } from "lucide-react";

export function Settings() {
  const { siteId } = useParams<{ siteId: string }>();
  const queryClient = useQueryClient();

  const { data: res } = useQuery({
    queryKey: ["site", siteId],
    queryFn: () => sitesApi.get(siteId!),
    enabled: !!siteId,
  });

  const site = res?.data;

  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [status, setStatus] = useState("setup");
  const [contentPolicy, setContentPolicy] = useState("");
  const [publishingInstructions, setPublishingInstructions] = useState("");
  const [competitors, setCompetitors] = useState("");
  const [topicClusters, setTopicClusters] = useState("");

  useEffect(() => {
    if (site) {
      setName(site.name);
      setDomain(site.domain);
      setStatus(site.status);
      setContentPolicy(site.contentPolicy || "");
      setPublishingInstructions(site.publishingInstructions || "");
      setCompetitors(
        site.competitors ? JSON.parse(site.competitors as string).join("\n") : ""
      );
      setTopicClusters(
        site.topicClusters
          ? JSON.parse(site.topicClusters as string).join("\n")
          : ""
      );
    }
  }, [site]);

  const save = useMutation({
    mutationFn: () =>
      sitesApi.update(siteId!, {
        name,
        domain,
        status: status as any,
        contentPolicy: contentPolicy || null,
        publishingInstructions: publishingInstructions || null,
        competitors: competitors
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean) as any,
        topicClusters: topicClusters
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean) as any,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["site", siteId] });
    },
  });

  if (!site) return null;

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Site Settings</h1>
        <button
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {save.isPending ? "Saving..." : "Save"}
        </button>
      </div>

      {save.isSuccess && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded text-sm text-green-700">
          Settings saved successfully.
        </div>
      )}

      <div className="space-y-6">
        {/* Basic info */}
        <Section title="General">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Site Name" value={name} onChange={setName} />
            <Field label="Domain" value={domain} onChange={setDomain} />
          </div>
          <div className="mt-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-md text-sm"
            >
              <option value="setup">Setup</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
            </select>
          </div>
        </Section>

        {/* Competitors */}
        <Section
          title="Competitors"
          description="One domain per line. Used by Link Builder and Strategist for competitive analysis."
        >
          <textarea
            value={competitors}
            onChange={(e) => setCompetitors(e.target.value)}
            placeholder="competitor1.com&#10;competitor2.com"
            rows={4}
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm font-mono"
          />
        </Section>

        {/* Topic clusters */}
        <Section
          title="Topic Clusters"
          description="One cluster per line. The Strategist assigns content to these clusters."
        >
          <textarea
            value={topicClusters}
            onChange={(e) => setTopicClusters(e.target.value)}
            placeholder="getting-started&#10;best-practices&#10;advanced-topics"
            rows={4}
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm font-mono"
          />
        </Section>

        {/* Content policy */}
        <Section
          title="Content Policy"
          description="Markdown instructions injected into the Writer and Editor agent prompts. Define language rules, tone guidelines, compliance requirements, and any words/phrases to always use or avoid."
        >
          <textarea
            value={contentPolicy}
            onChange={(e) => setContentPolicy(e.target.value)}
            placeholder="## Tone&#10;Professional but approachable.&#10;&#10;## Always use&#10;- 'customers' not 'users'&#10;&#10;## Never use&#10;- Competitor names&#10;- Unverified claims"
            rows={12}
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm font-mono"
          />
        </Section>

        {/* Publishing instructions */}
        <Section
          title="Publishing Instructions"
          description="Markdown instructions for the Web Developer agent on how to publish content to your site. Include API endpoints, authentication, git repos, CMS details, or any custom steps."
        >
          <textarea
            value={publishingInstructions}
            onChange={(e) => setPublishingInstructions(e.target.value)}
            placeholder="## Publishing via Blog API&#10;&#10;POST https://example.com/api/articles&#10;Authorization: Bearer $BLOG_API_SECRET&#10;&#10;Body: { slug, title, content, meta_description, status }&#10;&#10;## Content types&#10;- blog_post → /blog/{slug}/&#10;- guide → /guides/{slug}/"
            rows={12}
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm font-mono"
          />
        </Section>
      </div>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-6">
      <h2 className="font-semibold text-slate-900 mb-1">{title}</h2>
      {description && (
        <p className="text-sm text-slate-500 mb-4">{description}</p>
      )}
      {children}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
      />
    </div>
  );
}
