import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { agentsApi } from "../api/agents";
import { pipelineApi } from "../api/pipeline";
import { api } from "../api/client";
import {
  Bot,
  FileText,
  AlertTriangle,
  Clock,
  ArrowRight,
  ExternalLink,
  Link2,
  BarChart3,
  Activity as ActivityIcon,
} from "lucide-react";
import type {
  Agent,
  PipelineItem,
  Task,
  TechnicalIssue,
  ActivityEntry,
  LinkProspect,
  Report,
  ApiListResponse,
} from "@sem-agency/shared";

export function Dashboard() {
  const { siteId } = useParams<{ siteId: string }>();
  const navigate = useNavigate();

  const { data: agentsRes } = useQuery({
    queryKey: ["agents", siteId],
    queryFn: () => agentsApi.list(siteId!),
    enabled: !!siteId,
  });

  const { data: pipelineRes } = useQuery({
    queryKey: ["pipeline", siteId],
    queryFn: () => pipelineApi.list(siteId!),
    enabled: !!siteId,
  });

  const { data: tasksRes } = useQuery({
    queryKey: ["tasks", siteId, "pending"],
    queryFn: () => api.get<ApiListResponse<Task>>(`/sites/${siteId}/tasks?status=pending`),
    enabled: !!siteId,
  });

  const { data: issuesRes } = useQuery({
    queryKey: ["issues", siteId, "open"],
    queryFn: () => api.get<ApiListResponse<TechnicalIssue>>(`/sites/${siteId}/issues?status=open`),
    enabled: !!siteId,
  });

  const { data: activityRes } = useQuery({
    queryKey: ["activity", siteId, "dashboard"],
    queryFn: () => api.get<ApiListResponse<ActivityEntry>>(`/sites/${siteId}/activity?limit=5`),
    enabled: !!siteId,
  });

  const { data: prospectsRes } = useQuery({
    queryKey: ["link-prospects", siteId, "dashboard"],
    queryFn: () => api.get<ApiListResponse<LinkProspect>>(`/sites/${siteId}/links/prospects`),
    enabled: !!siteId,
  });

  const agents = agentsRes?.data || [];
  const pipeline = pipelineRes?.data || [];
  const pendingTasks = tasksRes?.data || [];
  const openIssues = issuesRes?.data || [];
  const activity = activityRes?.data || [];
  const prospects = prospectsRes?.data || [];

  const activeAgents = agents.filter((a) => a.status === "active").length;
  const published = pipeline.filter((p) => p.currentState === "published").length;
  const inProgress = pipeline.filter((p) =>
    ["in_writing", "in_review", "cmo_review"].includes(p.currentState)
  ).length;
  const needsReview = pipeline.filter((p) =>
    ["in_review", "cmo_review", "revision_needed"].includes(p.currentState)
  ).length;
  const criticalIssues = openIssues.filter((i) => i.severity === "critical").length;
  const wonProspects = prospects.filter((p) => p.state === "won").length;

  const go = (path: string) => navigate(`/site/${siteId}/${path}`);

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Dashboard</h1>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard
          icon={<Bot className="w-5 h-5 text-blue-500" />}
          label="Active Agents"
          value={activeAgents}
          total={agents.length}
          onClick={() => go("agents")}
        />
        <StatCard
          icon={<FileText className="w-5 h-5 text-green-500" />}
          label="Published"
          value={published}
          onClick={() => go("pipeline")}
        />
        <StatCard
          icon={<Clock className="w-5 h-5 text-amber-500" />}
          label="In Progress"
          value={inProgress}
          onClick={() => go("pipeline")}
        />
        <StatCard
          icon={<AlertTriangle className="w-5 h-5 text-red-500" />}
          label="Open Issues"
          value={openIssues.length}
          sublabel={criticalIssues > 0 ? `${criticalIssues} critical` : undefined}
          sublabelColor="text-red-500"
          onClick={() => go("issues")}
        />
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Pending tasks */}
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <SectionHeader label="Pending Tasks" count={pendingTasks.length} onClick={() => go("activity")} />
          {pendingTasks.length === 0 ? (
            <p className="text-sm text-slate-400">No pending tasks</p>
          ) : (
            <div className="space-y-1.5">
              {pendingTasks.slice(0, 8).map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between py-2 px-3 bg-slate-50 rounded text-sm hover:bg-slate-100 transition-colors cursor-default"
                >
                  <span className="font-mono text-xs text-slate-600">
                    {task.taskType.replace(/_/g, " ")}
                  </span>
                  <span className="text-xs text-slate-400">P{task.priority}</span>
                </div>
              ))}
              {pendingTasks.length > 8 && (
                <p className="text-xs text-slate-400 text-center pt-1">
                  +{pendingTasks.length - 8} more
                </p>
              )}
            </div>
          )}
        </div>

        {/* Agent status */}
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <SectionHeader label="Agents" count={agents.length} onClick={() => go("agents")} />
          <div className="space-y-1.5">
            {agents.map((agent) => (
              <div
                key={agent.id}
                onClick={() => go(`agents/${agent.id}`)}
                className="flex items-center justify-between py-2 px-3 bg-slate-50 rounded text-sm hover:bg-slate-100 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`w-2 h-2 rounded-full ${
                      agent.status === "active"
                        ? "bg-green-400"
                        : agent.status === "error"
                          ? "bg-red-400"
                          : "bg-yellow-400"
                    }`}
                  />
                  <span>{agent.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 capitalize">{agent.status}</span>
                  <ArrowRight className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pipeline overview */}
        <div className="bg-white rounded-lg border border-slate-200 p-6 col-span-2">
          <SectionHeader label="Content Pipeline" count={pipeline.length} onClick={() => go("pipeline")} />
          <div className="flex gap-3">
            {[
              { state: "proposed", color: "bg-slate-100 hover:bg-slate-200 text-slate-700" },
              { state: "approved", color: "bg-blue-50 hover:bg-blue-100 text-blue-700" },
              { state: "in_writing", color: "bg-amber-50 hover:bg-amber-100 text-amber-700" },
              { state: "in_review", color: "bg-purple-50 hover:bg-purple-100 text-purple-700" },
              { state: "cmo_review", color: "bg-orange-50 hover:bg-orange-100 text-orange-700" },
              { state: "ready_to_publish", color: "bg-emerald-50 hover:bg-emerald-100 text-emerald-700" },
              { state: "published", color: "bg-green-50 hover:bg-green-100 text-green-700" },
            ].map(({ state, color }) => {
              const count = pipeline.filter((p) => p.currentState === state).length;
              return (
                <div
                  key={state}
                  onClick={() => go("pipeline")}
                  className={`flex-1 text-center py-3 rounded-lg cursor-pointer transition-colors ${color}`}
                >
                  <div className="text-2xl font-bold">{count}</div>
                  <div className="text-[11px] capitalize mt-0.5 opacity-80">
                    {state.replace(/_/g, " ")}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Items needing attention */}
          {needsReview > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <button
                onClick={() => go("pipeline")}
                className="flex items-center gap-2 text-sm text-amber-600 hover:text-amber-700 font-medium transition-colors"
              >
                <Clock className="w-4 h-4" />
                {needsReview} item{needsReview !== 1 ? "s" : ""} awaiting review
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Recent activity */}
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <SectionHeader label="Recent Activity" onClick={() => go("activity")} />
          {activity.length === 0 ? (
            <p className="text-sm text-slate-400">No recent activity</p>
          ) : (
            <div className="space-y-2.5">
              {activity.slice(0, 5).map((entry) => (
                <div
                  key={entry.id}
                  onClick={() => go("activity")}
                  className="flex items-start gap-2.5 cursor-pointer group"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 flex-shrink-0 group-hover:bg-blue-500 transition-colors" />
                  <div className="min-w-0">
                    <p className="text-sm text-slate-700 truncate group-hover:text-blue-600 transition-colors">
                      {entry.action}
                    </p>
                    <p className="text-xs text-slate-400">
                      {entry.actor} &middot; {formatTimeAgo(entry.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Link building summary */}
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <SectionHeader label="Link Building" count={prospects.length} onClick={() => go("links")} />
          {prospects.length === 0 ? (
            <p className="text-sm text-slate-400">No prospects yet</p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: "Discovered", count: prospects.filter((p) => p.state === "discovered").length },
                  { label: "Outreach", count: prospects.filter((p) => ["sent", "follow_up"].includes(p.state)).length },
                  { label: "Won", count: wonProspects },
                ].map(({ label, count: c }) => (
                  <div
                    key={label}
                    onClick={() => go("links")}
                    className="text-center py-2 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <div className="text-lg font-bold text-slate-900">{c}</div>
                    <div className="text-[11px] text-slate-500">{label}</div>
                  </div>
                ))}
              </div>
              {prospects.slice(0, 3).map((p) => (
                <div
                  key={p.id}
                  onClick={() => go("links")}
                  className="flex items-center justify-between py-1.5 text-sm cursor-pointer hover:text-blue-600 transition-colors group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Link2 className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500 flex-shrink-0" />
                    <span className="truncate">{p.domain}</span>
                  </div>
                  <span className="text-xs text-slate-400 capitalize flex-shrink-0 ml-2">
                    {p.state.replace(/_/g, " ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SectionHeader({
  label,
  count,
  onClick,
}: {
  label: string;
  count?: number;
  onClick: () => void;
}) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="font-semibold text-slate-900">
        {label}
        {count !== undefined && (
          <span className="text-sm font-normal text-slate-400 ml-1.5">({count})</span>
        )}
      </h2>
      <button
        onClick={onClick}
        className="flex items-center gap-1 text-xs text-slate-400 hover:text-blue-600 font-medium transition-colors"
      >
        View all
        <ArrowRight className="w-3 h-3" />
      </button>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  total,
  sublabel,
  sublabelColor,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  total?: number;
  sublabel?: string;
  sublabelColor?: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="bg-white rounded-lg border border-slate-200 p-4 text-left hover:border-slate-300 hover:shadow-sm transition-all group"
    >
      <div className="flex items-center justify-between mb-2">
        {icon}
        <ArrowRight className="w-4 h-4 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
      <div className="text-2xl font-bold text-slate-900">
        {value}
        {total !== undefined && (
          <span className="text-sm text-slate-400 font-normal">/{total}</span>
        )}
      </div>
      <div className="text-sm text-slate-500">{label}</div>
      {sublabel && (
        <div className={`text-xs mt-0.5 ${sublabelColor || "text-slate-400"}`}>{sublabel}</div>
      )}
    </button>
  );
}

function formatTimeAgo(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}
