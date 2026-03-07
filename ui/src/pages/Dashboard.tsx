import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { agentsApi } from "../api/agents";
import { pipelineApi } from "../api/pipeline";
import { api } from "../api/client";
import { Bot, FileText, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import type { Agent, PipelineItem, Task, TechnicalIssue, ApiListResponse } from "@sem-agency/shared";

export function Dashboard() {
  const { siteId } = useParams<{ siteId: string }>();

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

  const agents = agentsRes?.data || [];
  const pipeline = pipelineRes?.data || [];
  const pendingTasks = tasksRes?.data || [];
  const openIssues = issuesRes?.data || [];

  const activeAgents = agents.filter((a) => a.status === "active").length;
  const published = pipeline.filter((p) => p.currentState === "published").length;
  const inProgress = pipeline.filter((p) =>
    ["in_writing", "in_review", "cmo_review"].includes(p.currentState)
  ).length;

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Dashboard</h1>

      {/* Stats grid */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <StatCard
          icon={<Bot className="w-5 h-5 text-blue-500" />}
          label="Active Agents"
          value={activeAgents}
          total={agents.length}
        />
        <StatCard
          icon={<FileText className="w-5 h-5 text-green-500" />}
          label="Published"
          value={published}
        />
        <StatCard
          icon={<Clock className="w-5 h-5 text-yellow-500" />}
          label="In Progress"
          value={inProgress}
        />
        <StatCard
          icon={<AlertTriangle className="w-5 h-5 text-red-500" />}
          label="Open Issues"
          value={openIssues.length}
        />
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Pending tasks */}
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <h2 className="font-semibold text-slate-900 mb-4">Pending Tasks</h2>
          {pendingTasks.length === 0 ? (
            <p className="text-sm text-slate-400">No pending tasks</p>
          ) : (
            <div className="space-y-2">
              {pendingTasks.slice(0, 8).map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between py-2 px-3 bg-slate-50 rounded text-sm"
                >
                  <span className="font-mono text-xs text-slate-600">
                    {task.taskType}
                  </span>
                  <span className="text-xs text-slate-400">
                    P{task.priority}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Agent status */}
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <h2 className="font-semibold text-slate-900 mb-4">Agents</h2>
          <div className="space-y-2">
            {agents.map((agent) => (
              <div
                key={agent.id}
                className="flex items-center justify-between py-2 px-3 bg-slate-50 rounded text-sm"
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
                <span className="text-xs text-slate-400 capitalize">
                  {agent.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Pipeline overview */}
        <div className="bg-white rounded-lg border border-slate-200 p-6 col-span-2">
          <h2 className="font-semibold text-slate-900 mb-4">
            Content Pipeline
          </h2>
          <div className="flex gap-4">
            {[
              "proposed",
              "approved",
              "in_writing",
              "in_review",
              "cmo_review",
              "published",
            ].map((state) => {
              const count = pipeline.filter(
                (p) => p.currentState === state
              ).length;
              return (
                <div
                  key={state}
                  className="flex-1 text-center py-3 bg-slate-50 rounded"
                >
                  <div className="text-2xl font-bold text-slate-900">
                    {count}
                  </div>
                  <div className="text-xs text-slate-500 capitalize mt-1">
                    {state.replace(/_/g, " ")}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  total,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  total?: number;
}) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4">
      <div className="flex items-center gap-2 mb-2">{icon}</div>
      <div className="text-2xl font-bold text-slate-900">
        {value}
        {total !== undefined && (
          <span className="text-sm text-slate-400 font-normal">/{total}</span>
        )}
      </div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}
