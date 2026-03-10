import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { agentsApi } from "../api/agents";
import { Bot, Pause, Play, Settings } from "lucide-react";

const AGENT_DESCRIPTIONS: Record<string, string> = {
  strategist: "Keyword research, content briefs, and editorial strategy",
  writer: "Writes articles from approved briefs with SEO optimization",
  editor: "Reviews drafts for quality, SEO compliance, and content policy",
  technical_seo: "Site health checks, Core Web Vitals, crawl analysis",
  analytics: "Performance tracking, anomaly detection, reporting",
  web_developer: "Code fixes, landing page creation, technical remediation",
  link_builder: "Backlink prospecting, competitor analysis, opportunity scoring",
  link_outreach: "Email outreach campaigns, follow-ups, relationship management",
};

const MODEL_LABELS: Record<string, string> = {
  opus: "Claude Opus",
  sonnet: "Claude Sonnet",
  haiku: "Claude Haiku",
};

export function Agents() {
  const { siteId } = useParams<{ siteId: string }>();
  const queryClient = useQueryClient();

  const { data: res } = useQuery({
    queryKey: ["agents", siteId],
    queryFn: () => agentsApi.list(siteId!),
    enabled: !!siteId,
  });

  const toggleAgent = useMutation({
    mutationFn: ({ agentId, status }: { agentId: string; status: string }) =>
      agentsApi.update(siteId!, agentId, { status: status as any }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents", siteId] });
    },
  });

  const agents = res?.data || [];

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Agents</h1>

      <div className="grid grid-cols-2 gap-4">
        {agents.map((agent) => (
          <div
            key={agent.id}
            className="bg-white rounded-lg border border-slate-200 p-5"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                  <Bot className="w-5 h-5 text-blue-500" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">{agent.name}</h3>
                  <p className="text-xs text-slate-400">
                    {MODEL_LABELS[agent.model as string] || agent.model as string}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Link
                  to={agent.id}
                  className="p-2 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition"
                  title="Configure prompt"
                >
                  <Settings className="w-4 h-4" />
                </Link>
                <button
                  onClick={() =>
                    toggleAgent.mutate({
                      agentId: agent.id,
                      status: agent.status === "active" ? "paused" : "active",
                    })
                  }
                  className={`p-2 rounded-md transition ${
                    agent.status === "active"
                      ? "hover:bg-yellow-50 text-yellow-600"
                      : "hover:bg-green-50 text-green-600"
                  }`}
                  title={agent.status === "active" ? "Pause" : "Resume"}
                >
                  {agent.status === "active" ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <p className="text-sm text-slate-500 mb-3">
              {AGENT_DESCRIPTIONS[agent.type] || agent.type}
            </p>

            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5">
                <div
                  className={`w-2 h-2 rounded-full ${
                    agent.status === "active"
                      ? "bg-green-400"
                      : agent.status === "error"
                      ? "bg-red-400"
                      : "bg-yellow-400"
                  }`}
                />
                <span className="text-slate-500 capitalize">{agent.status}</span>
              </div>
              {agent.lastHeartbeatAt && (
                <span className="text-slate-400">
                  Last run:{" "}
                  {new Date(agent.lastHeartbeatAt).toLocaleString()}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
