import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { sitesApi } from "../api/sites";
import MDEditor from "@uiw/react-md-editor";
import {
  Save,
  Globe,
  ListTree,
  Shield,
  BookOpen,
  Swords,
  Check,
} from "lucide-react";

const TABS = [
  { id: "general", label: "General", icon: Globe },
  { id: "competitors", label: "Competitors", icon: Swords },
  { id: "clusters", label: "Topic Clusters", icon: ListTree },
  { id: "policy", label: "Content Policy", icon: Shield },
  { id: "publishing", label: "Publishing", icon: BookOpen },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function Settings() {
  const { siteId } = useParams<{ siteId: string }>();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabId>("general");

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
    <div className="flex h-[calc(100vh-4rem)] -m-8">
      {/* Secondary nav */}
      <div className="w-52 shrink-0 border-r border-slate-200 bg-slate-50/50 flex flex-col">
        <div className="px-5 pt-5 pb-3">
          <h1 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">
            Settings
          </h1>
        </div>
        <nav className="flex-1 px-2 space-y-0.5">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors ${
                tab === id
                  ? "bg-white text-slate-900 shadow-sm font-medium"
                  : "text-slate-500 hover:text-slate-700 hover:bg-white/60"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-200">
          <button
            onClick={() => save.mutate()}
            disabled={save.isPending}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            {save.isSuccess ? (
              <>
                <Check className="w-4 h-4" />
                Saved
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                {save.isPending ? "Saving..." : "Save Changes"}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 min-w-0 overflow-auto">
        <div className="h-full flex flex-col p-6 max-w-6xl">
          {tab === "general" && (
            <>
              <TabHeader
                title="General"
                description="Basic site identity and status."
              />
              <div className="space-y-5 max-w-md">
                <Field label="Site Name" value={name} onChange={setName} />
                <Field label="Domain" value={domain} onChange={setDomain} />
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
                  >
                    <option value="setup">Setup</option>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {tab === "competitors" && (
            <>
              <TabHeader
                title="Competitors"
                description="One domain per line. Used by Link Builder and Strategist for competitive analysis."
              />
              <textarea
                value={competitors}
                onChange={(e) => setCompetitors(e.target.value)}
                placeholder={"competitor1.com\ncompetitor2.com"}
                className="flex-1 min-h-0 w-full px-4 py-3 border border-slate-300 rounded-md text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
              />
            </>
          )}

          {tab === "clusters" && (
            <>
              <TabHeader
                title="Topic Clusters"
                description="One cluster per line. The Strategist assigns briefs to these clusters."
              />
              <textarea
                value={topicClusters}
                onChange={(e) => setTopicClusters(e.target.value)}
                placeholder={"getting-started\nbest-practices\nadvanced-topics"}
                className="flex-1 min-h-0 w-full px-4 py-3 border border-slate-300 rounded-md text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
              />
            </>
          )}

          {tab === "policy" && (
            <div data-color-mode="light" className="flex flex-col flex-1 min-h-0">
              <TabHeader
                title="Content Policy"
                description="Markdown instructions injected into Writer and Editor agent prompts. Define language rules, tone, compliance requirements, and words to use or avoid."
              />
              <MDEditor
                value={contentPolicy}
                onChange={(val) => setContentPolicy(val || "")}
                height="100%"
                visibleDragbar={false}
                preview="live"
                className="flex-1 !border-slate-300"
              />
            </div>
          )}

          {tab === "publishing" && (
            <div data-color-mode="light" className="flex flex-col flex-1 min-h-0">
              <TabHeader
                title="Publishing Instructions"
                description="Markdown instructions for the Web Developer agent. Include API endpoints, authentication, git repos, CMS details, or custom publishing steps."
              />
              <MDEditor
                value={publishingInstructions}
                onChange={(val) => setPublishingInstructions(val || "")}
                height="100%"
                visibleDragbar={false}
                preview="live"
                className="flex-1 !border-slate-300"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TabHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mb-4 shrink-0">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <p className="text-sm text-slate-500 mt-0.5">{description}</p>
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
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
      />
    </div>
  );
}
