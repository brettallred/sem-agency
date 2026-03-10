import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import type { TechnicalIssue, ApiListResponse } from "@sem-agency/shared";
import {
  AlertTriangle,
  CheckCircle2,
  X,
  ExternalLink,
  Clock,
  ArrowRight,
  Shield,
  ShieldAlert,
  ShieldCheck,
  EyeOff,
  Wrench,
  ChevronRight,
  Globe,
} from "lucide-react";

const severityConfig: Record<
  string,
  { bg: string; text: string; border: string; icon: string; dot: string }
> = {
  critical: {
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
    icon: "text-red-500",
    dot: "bg-red-500",
  },
  high: {
    bg: "bg-orange-50",
    text: "text-orange-700",
    border: "border-orange-200",
    icon: "text-orange-500",
    dot: "bg-orange-500",
  },
  medium: {
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
    icon: "text-amber-500",
    dot: "bg-amber-500",
  },
  low: {
    bg: "bg-slate-50",
    text: "text-slate-600",
    border: "border-slate-200",
    icon: "text-slate-400",
    dot: "bg-slate-400",
  },
};

const statusConfig: Record<
  string,
  { label: string; bg: string; text: string; ringColor: string }
> = {
  open: {
    label: "Open",
    bg: "bg-red-50",
    text: "text-red-700",
    ringColor: "ring-red-200",
  },
  in_progress: {
    label: "In Progress",
    bg: "bg-blue-50",
    text: "text-blue-700",
    ringColor: "ring-blue-200",
  },
  resolved: {
    label: "Resolved",
    bg: "bg-green-50",
    text: "text-green-700",
    ringColor: "ring-green-200",
  },
  ignored: {
    label: "Ignored",
    bg: "bg-slate-50",
    text: "text-slate-500",
    ringColor: "ring-slate-200",
  },
};

type StatusFilter = "all" | "open" | "in_progress" | "resolved" | "ignored";

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function parseAffectedUrls(urls: string | string[]): string[] {
  if (Array.isArray(urls)) return urls;
  try {
    const parsed = JSON.parse(urls);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function Issues() {
  const { siteId } = useParams<{ siteId: string }>();
  const queryClient = useQueryClient();
  const [selectedIssue, setSelectedIssue] = useState<TechnicalIssue | null>(
    null
  );
  const [filter, setFilter] = useState<StatusFilter>("all");

  const { data: res } = useQuery({
    queryKey: ["issues", siteId],
    queryFn: () =>
      api.get<ApiListResponse<TechnicalIssue>>(`/sites/${siteId}/issues`),
    enabled: !!siteId,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      issueId,
      status,
    }: {
      issueId: string;
      status: string;
    }) =>
      api.patch<{ data: TechnicalIssue }>(
        `/sites/${siteId}/issues/${issueId}`,
        { status }
      ),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["issues", siteId] });
      setSelectedIssue(res.data);
    },
  });

  const issues = res?.data || [];

  const filteredIssues =
    filter === "all" ? issues : issues.filter((i) => i.status === filter);

  const openCount = issues.filter(
    (i) => i.status === "open" || i.status === "in_progress"
  ).length;
  const resolvedCount = issues.filter((i) => i.status === "resolved").length;
  const criticalCount = issues.filter(
    (i) => i.severity === "critical" && i.status !== "resolved" && i.status !== "ignored"
  ).length;

  const trayOpen = selectedIssue !== null;

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Technical SEO Issues
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {issues.length} total &middot; {openCount} open &middot;{" "}
            {resolvedCount} resolved
            {criticalCount > 0 && (
              <span className="text-red-600 font-medium">
                {" "}
                &middot; {criticalCount} critical
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Status filter tabs */}
      <div className="flex gap-1 mb-5 bg-slate-100 rounded-lg p-1 w-fit">
        {(
          [
            { key: "all", label: "All" },
            { key: "open", label: "Open" },
            { key: "in_progress", label: "In Progress" },
            { key: "resolved", label: "Resolved" },
            { key: "ignored", label: "Ignored" },
          ] as { key: StatusFilter; label: string }[]
        ).map(({ key, label }) => {
          const count =
            key === "all"
              ? issues.length
              : issues.filter((i) => i.status === key).length;
          return (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-sm rounded-md transition-all ${
                filter === key
                  ? "bg-white text-slate-900 shadow-sm font-medium"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {label}
              {count > 0 && (
                <span
                  className={`ml-1.5 text-xs ${
                    filter === key ? "text-slate-500" : "text-slate-400"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Issues list */}
      <div className="space-y-2">
        {issues.length === 0 ? (
          <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
            <ShieldCheck className="w-10 h-10 text-green-400 mx-auto mb-3" />
            <p className="text-slate-600 font-medium">No issues detected</p>
            <p className="text-sm text-slate-400 mt-1">
              The Technical SEO agent will populate this when it runs health
              checks
            </p>
          </div>
        ) : filteredIssues.length === 0 ? (
          <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
            <p className="text-slate-500">No issues match this filter</p>
          </div>
        ) : (
          filteredIssues.map((issue) => {
            const sev = severityConfig[issue.severity] || severityConfig.low;
            const stat = statusConfig[issue.status] || statusConfig.open;
            const isSelected = selectedIssue?.id === issue.id;
            const urls = parseAffectedUrls(issue.affectedUrls);

            return (
              <button
                key={issue.id}
                onClick={() => setSelectedIssue(issue)}
                className={`w-full text-left bg-white rounded-lg border p-4 flex items-center gap-4 transition-all hover:shadow-md hover:border-slate-300 group cursor-pointer ${
                  isSelected
                    ? "border-blue-400 ring-2 ring-blue-100 shadow-md"
                    : "border-slate-200"
                }`}
              >
                {/* Severity dot */}
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div className={`w-2.5 h-2.5 rounded-full ${sev.dot}`} />
                </div>

                {/* Main content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span
                      className={`font-medium text-slate-900 truncate ${
                        issue.status === "resolved"
                          ? "line-through text-slate-400"
                          : ""
                      }`}
                    >
                      {issue.issue}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span className="text-slate-500">{issue.category}</span>
                    {urls.length > 0 && (
                      <span className="flex items-center gap-1">
                        <Globe className="w-3 h-3" />
                        {urls.length} URL{urls.length !== 1 ? "s" : ""}
                      </span>
                    )}
                    <span>{formatDate(issue.createdAt)}</span>
                  </div>
                </div>

                {/* Right side badges */}
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${sev.bg} ${sev.text}`}
                  >
                    {issue.severity}
                  </span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ring-1 ${stat.bg} ${stat.text} ${stat.ringColor}`}
                  >
                    {stat.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Backdrop */}
      {trayOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-40 transition-opacity"
          onClick={() => setSelectedIssue(null)}
        />
      )}

      {/* Slide-out detail tray */}
      <div
        className={`fixed top-0 right-0 h-full w-[520px] max-w-[calc(100vw-80px)] bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out ${
          trayOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {selectedIssue && (
          <IssueDetailTray
            issue={selectedIssue}
            siteId={siteId!}
            onClose={() => setSelectedIssue(null)}
            onStatusChange={(status) =>
              updateMutation.mutate({
                issueId: selectedIssue.id,
                status,
              })
            }
            isUpdating={updateMutation.isPending}
          />
        )}
      </div>
    </div>
  );
}

function IssueDetailTray({
  issue,
  siteId,
  onClose,
  onStatusChange,
  isUpdating,
}: {
  issue: TechnicalIssue;
  siteId: string;
  onClose: () => void;
  onStatusChange: (status: string) => void;
  isUpdating: boolean;
}) {
  const sev = severityConfig[issue.severity] || severityConfig.low;
  const stat = statusConfig[issue.status] || statusConfig.open;
  const urls = parseAffectedUrls(issue.affectedUrls);

  // Define available transitions based on current status
  const transitions: { status: string; label: string; icon: typeof ArrowRight; style: string }[] =
    [];

  if (issue.status === "open") {
    transitions.push(
      {
        status: "in_progress",
        label: "Start Working",
        icon: Wrench,
        style: "bg-blue-600 hover:bg-blue-700 text-white",
      },
      {
        status: "resolved",
        label: "Mark Resolved",
        icon: ShieldCheck,
        style: "bg-green-600 hover:bg-green-700 text-white",
      },
      {
        status: "ignored",
        label: "Ignore",
        icon: EyeOff,
        style:
          "bg-white hover:bg-slate-50 text-slate-600 border border-slate-300",
      }
    );
  } else if (issue.status === "in_progress") {
    transitions.push(
      {
        status: "resolved",
        label: "Mark Resolved",
        icon: ShieldCheck,
        style: "bg-green-600 hover:bg-green-700 text-white",
      },
      {
        status: "open",
        label: "Reopen",
        icon: ShieldAlert,
        style:
          "bg-white hover:bg-slate-50 text-slate-600 border border-slate-300",
      }
    );
  } else if (issue.status === "resolved") {
    transitions.push({
      status: "open",
      label: "Reopen Issue",
      icon: ShieldAlert,
      style:
        "bg-white hover:bg-slate-50 text-slate-600 border border-slate-300",
    });
  } else if (issue.status === "ignored") {
    transitions.push({
      status: "open",
      label: "Reopen Issue",
      icon: ShieldAlert,
      style:
        "bg-white hover:bg-slate-50 text-slate-600 border border-slate-300",
    });
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-start justify-between p-5 border-b border-slate-200">
        <div className="flex-1 min-w-0 pr-4">
          <div className="flex items-center gap-2 mb-2">
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${sev.bg} ${sev.text}`}
            >
              {issue.severity}
            </span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full ring-1 ${stat.bg} ${stat.text} ${stat.ringColor}`}
            >
              {stat.label}
            </span>
          </div>
          <h2 className="text-lg font-semibold text-slate-900 leading-snug">
            {issue.issue}
          </h2>
          <p className="text-sm text-slate-500 mt-1">{issue.category}</p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto">
        {/* Status actions */}
        {transitions.length > 0 && (
          <div className="p-5 border-b border-slate-100">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
              Actions
            </div>
            <div className="flex flex-wrap gap-2">
              {transitions.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.status}
                    onClick={() => onStatusChange(t.status)}
                    disabled={isUpdating}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors disabled:opacity-50 ${t.style}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Recommendation */}
        {issue.recommendation && (
          <div className="p-5 border-b border-slate-100">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
              Recommendation
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-sm text-slate-700 leading-relaxed">
              {issue.recommendation}
            </div>
          </div>
        )}

        {/* Affected URLs */}
        {urls.length > 0 && (
          <div className="p-5 border-b border-slate-100">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
              Affected URLs
              <span className="ml-1.5 text-slate-300 normal-case">
                ({urls.length})
              </span>
            </div>
            <div className="space-y-1.5">
              {urls.map((url, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 group/url"
                >
                  <Globe className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  {url.startsWith("http") ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 hover:text-blue-800 hover:underline truncate"
                    >
                      {url.replace(/^https?:\/\//, "")}
                    </a>
                  ) : (
                    <span className="text-sm text-slate-600 truncate font-mono">
                      {url}
                    </span>
                  )}
                  {url.startsWith("http") && (
                    <ExternalLink className="w-3 h-3 text-slate-300 opacity-0 group-hover/url:opacity-100 transition-opacity shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Timeline */}
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
            Timeline
          </div>
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                <Clock className="w-3 h-3 text-slate-400" />
              </div>
              <div>
                <div className="text-sm text-slate-600">Issue detected</div>
                <div className="text-xs text-slate-400">
                  {formatDate(issue.createdAt)}
                </div>
              </div>
            </div>
            {issue.status === "in_progress" && (
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                  <Wrench className="w-3 h-3 text-blue-500" />
                </div>
                <div>
                  <div className="text-sm text-slate-600">
                    Marked as in progress
                  </div>
                </div>
              </div>
            )}
            {issue.resolvedAt && (
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="w-3 h-3 text-green-500" />
                </div>
                <div>
                  <div className="text-sm text-slate-600">Resolved</div>
                  <div className="text-xs text-slate-400">
                    {formatDate(issue.resolvedAt)}
                  </div>
                </div>
              </div>
            )}
            {issue.status === "ignored" && (
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                  <EyeOff className="w-3 h-3 text-slate-400" />
                </div>
                <div>
                  <div className="text-sm text-slate-600">Ignored</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
