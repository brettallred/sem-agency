import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import type { ActivityEntry, ApiListResponse } from "@sem-agency/shared";
import {
  Bot,
  User,
  Settings,
  ChevronRight,
  X,
  Clock,
  FileText,
  Tag,
  CheckCircle2,
  RotateCcw,
  Layers,
} from "lucide-react";

const actorTypeConfig: Record<
  string,
  { label: string; bg: string; text: string; iconBg: string }
> = {
  agent: {
    label: "Agent",
    bg: "bg-blue-100",
    text: "text-blue-700",
    iconBg: "bg-blue-50",
  },
  user: {
    label: "User",
    bg: "bg-green-100",
    text: "text-green-700",
    iconBg: "bg-green-50",
  },
  system: {
    label: "System",
    bg: "bg-slate-100",
    text: "text-slate-600",
    iconBg: "bg-slate-50",
  },
};

const actorIcons: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  agent: Bot,
  user: User,
  system: Settings,
};

function safeParseJson(val: unknown): Record<string, unknown> | null {
  if (!val) return null;
  if (typeof val === "object" && !Array.isArray(val))
    return val as Record<string, unknown>;
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      if (typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch {
      /* ignore */
    }
  }
  return null;
}

function formatKey(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

type StatusTab = "active" | "resolved";

/**
 * Group entries by their action+entityType signature for bulk operations.
 */
function findSimilarEntries(
  entries: ActivityEntry[],
  entry: ActivityEntry
): ActivityEntry[] {
  return entries.filter(
    (e) =>
      e.id !== entry.id &&
      e.action === entry.action &&
      e.entityType === entry.entityType &&
      !e.resolvedAt
  );
}

export function Activity() {
  const { siteId } = useParams<{ siteId: string }>();
  const queryClient = useQueryClient();
  const [selectedEntry, setSelectedEntry] = useState<ActivityEntry | null>(null);
  const [tab, setTab] = useState<StatusTab>("active");

  const { data: res } = useQuery({
    queryKey: ["activity", siteId, tab],
    queryFn: () =>
      api.get<ApiListResponse<ActivityEntry>>(
        `/sites/${siteId}/activity?status=${tab}`
      ),
    enabled: !!siteId,
  });

  // Also fetch active count for the badge when on resolved tab
  const { data: activeRes } = useQuery({
    queryKey: ["activity", siteId, "active"],
    queryFn: () =>
      api.get<ApiListResponse<ActivityEntry>>(
        `/sites/${siteId}/activity?status=active`
      ),
    enabled: !!siteId && tab === "resolved",
  });

  const { data: resolvedRes } = useQuery({
    queryKey: ["activity", siteId, "resolved"],
    queryFn: () =>
      api.get<ApiListResponse<ActivityEntry>>(
        `/sites/${siteId}/activity?status=resolved`
      ),
    enabled: !!siteId && tab === "active",
  });

  const resolveMutation = useMutation({
    mutationFn: (entryId: string) =>
      api.patch(`/sites/${siteId}/activity/${entryId}`, {
        resolvedAt: new Date().toISOString(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity", siteId] });
      setSelectedEntry(null);
    },
  });

  const unresolveMutation = useMutation({
    mutationFn: (entryId: string) =>
      api.patch(`/sites/${siteId}/activity/${entryId}`, {
        resolvedAt: null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity", siteId] });
      setSelectedEntry(null);
    },
  });

  const bulkResolveMutation = useMutation({
    mutationFn: (ids: string[]) =>
      api.post(`/sites/${siteId}/activity/bulk-resolve`, { ids }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity", siteId] });
      setSelectedEntry(null);
    },
  });

  const entries = res?.data || [];
  const activeCount =
    tab === "active" ? entries.length : activeRes?.data?.length ?? 0;
  const resolvedCount =
    tab === "resolved" ? entries.length : resolvedRes?.data?.length ?? 0;
  const trayOpen = selectedEntry !== null;

  // Find similar entries for the selected item (for bulk resolve)
  const similarEntries = selectedEntry
    ? findSimilarEntries(entries, selectedEntry)
    : [];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Activity Log</h1>
          <p className="text-sm text-slate-500 mt-1">
            {activeCount} active &middot; {resolvedCount} resolved
          </p>
        </div>
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 mb-5 bg-slate-100 rounded-lg p-1 w-fit">
        <button
          onClick={() => setTab("active")}
          className={`px-3 py-1.5 text-sm rounded-md transition-all ${
            tab === "active"
              ? "bg-white text-slate-900 shadow-sm font-medium"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          Active
          {activeCount > 0 && (
            <span
              className={`ml-1.5 text-xs ${
                tab === "active" ? "text-slate-500" : "text-slate-400"
              }`}
            >
              {activeCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab("resolved")}
          className={`px-3 py-1.5 text-sm rounded-md transition-all ${
            tab === "resolved"
              ? "bg-white text-slate-900 shadow-sm font-medium"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          Resolved
          {resolvedCount > 0 && (
            <span
              className={`ml-1.5 text-xs ${
                tab === "resolved" ? "text-slate-500" : "text-slate-400"
              }`}
            >
              {resolvedCount}
            </span>
          )}
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-8 text-center text-slate-400">
          {tab === "active"
            ? "No active entries"
            : "No resolved entries"}
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => {
            const config =
              actorTypeConfig[entry.actorType] || actorTypeConfig.system;
            const Icon = actorIcons[entry.actorType] || Settings;
            const isSelected = selectedEntry?.id === entry.id;
            const isError =
              entry.action.includes("failed") ||
              (safeParseJson(entry.details)?.error != null);

            return (
              <button
                key={entry.id}
                onClick={() => setSelectedEntry(entry)}
                className={`w-full text-left bg-white rounded-lg border p-4 flex items-center gap-4 transition-all hover:shadow-md hover:border-slate-300 group cursor-pointer ${
                  isSelected
                    ? "border-blue-400 ring-2 ring-blue-100 shadow-md"
                    : "border-slate-200"
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    isError ? "bg-red-50" : config.iconBg
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${
                      isError
                        ? "text-red-500"
                        : entry.actorType === "agent"
                        ? "text-blue-500"
                        : entry.actorType === "user"
                        ? "text-green-500"
                        : "text-slate-400"
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm">
                    <span className="font-medium text-slate-900">
                      {entry.actor}
                    </span>{" "}
                    <span
                      className={
                        isError ? "text-red-600" : "text-slate-500"
                      }
                    >
                      {entry.action}
                    </span>{" "}
                    <span className="text-slate-700">{entry.entityType}</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {formatDate(entry.createdAt)}
                    {entry.resolvedAt && (
                      <span className="ml-2 text-green-500">
                        Resolved {formatDate(entry.resolvedAt)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isError && (
                    <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-red-50 text-red-600">
                      Error
                    </span>
                  )}
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${config.bg} ${config.text}`}
                  >
                    {config.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Backdrop */}
      {trayOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-40 transition-opacity"
          onClick={() => setSelectedEntry(null)}
        />
      )}

      {/* Slide-out detail tray */}
      <div
        className={`fixed top-0 right-0 h-full w-[520px] max-w-[calc(100vw-80px)] bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out ${
          trayOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {selectedEntry && (
          <ActivityDetailTray
            entry={selectedEntry}
            similarEntries={similarEntries}
            onClose={() => setSelectedEntry(null)}
            onResolve={() => resolveMutation.mutate(selectedEntry.id)}
            onUnresolve={() => unresolveMutation.mutate(selectedEntry.id)}
            onBulkResolve={() => {
              const allIds = [
                selectedEntry.id,
                ...similarEntries.map((e) => e.id),
              ];
              bulkResolveMutation.mutate(allIds);
            }}
            isResolving={
              resolveMutation.isPending ||
              bulkResolveMutation.isPending
            }
            isUnresolving={unresolveMutation.isPending}
          />
        )}
      </div>
    </div>
  );
}

function ActivityDetailTray({
  entry,
  similarEntries,
  onClose,
  onResolve,
  onUnresolve,
  onBulkResolve,
  isResolving,
  isUnresolving,
}: {
  entry: ActivityEntry;
  similarEntries: ActivityEntry[];
  onClose: () => void;
  onResolve: () => void;
  onUnresolve: () => void;
  onBulkResolve: () => void;
  isResolving: boolean;
  isUnresolving: boolean;
}) {
  const config =
    actorTypeConfig[entry.actorType] || actorTypeConfig.system;
  const Icon = actorIcons[entry.actorType] || Settings;
  const isResolved = !!entry.resolvedAt;

  return (
    <>
      {/* Header */}
      <div className="flex items-start justify-between p-5 border-b border-slate-200">
        <div className="flex-1 min-w-0 pr-4">
          <div className="flex items-center gap-2 mb-2">
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${config.bg} ${config.text}`}
            >
              {config.label}
            </span>
            {isResolved && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-100 text-green-700">
                Resolved
              </span>
            )}
          </div>
          <h2 className="text-lg font-semibold text-slate-900 leading-snug">
            {entry.actor}{" "}
            <span className="font-normal text-slate-500">{entry.action}</span>{" "}
            {entry.entityType}
          </h2>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Actions bar */}
      <div className="px-5 py-3 border-b border-slate-100 flex gap-2 bg-slate-50/50">
        {isResolved ? (
          <button
            onClick={onUnresolve}
            disabled={isUnresolving}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 disabled:opacity-50"
          >
            <RotateCcw className="w-3 h-3" />
            Unresolve
          </button>
        ) : (
          <>
            <button
              onClick={onResolve}
              disabled={isResolving}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
            >
              <CheckCircle2 className="w-3 h-3" />
              Resolve
            </button>
            {similarEntries.length > 0 && (
              <button
                onClick={onBulkResolve}
                disabled={isResolving}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition bg-green-50 text-green-700 hover:bg-green-100 border border-green-200 disabled:opacity-50"
              >
                <Layers className="w-3 h-3" />
                Resolve all {similarEntries.length + 1} similar
              </button>
            )}
          </>
        )}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto">
        {/* Actor info */}
        <div className="p-5 border-b border-slate-100">
          <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
            Actor
          </div>
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center ${config.iconBg}`}
            >
              <Icon
                className={`w-5 h-5 ${
                  entry.actorType === "agent"
                    ? "text-blue-500"
                    : entry.actorType === "user"
                    ? "text-green-500"
                    : "text-slate-400"
                }`}
              />
            </div>
            <div>
              <div className="text-sm font-medium text-slate-900">
                {entry.actor}
              </div>
              <div className="text-xs text-slate-400 capitalize">
                {entry.actorType}
              </div>
            </div>
          </div>
        </div>

        {/* Action details */}
        <div className="p-5 border-b border-slate-100">
          <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
            Action Details
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-start gap-2">
              <FileText className="w-3.5 h-3.5 text-slate-300 mt-0.5" />
              <div>
                <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                  Action
                </div>
                <div className="text-sm text-slate-800">{entry.action}</div>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Tag className="w-3.5 h-3.5 text-slate-300 mt-0.5" />
              <div>
                <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                  Entity Type
                </div>
                <div className="text-sm text-slate-800">
                  {entry.entityType}
                </div>
              </div>
            </div>
          </div>
          {entry.entityId && (
            <div className="mt-3 flex items-start gap-2">
              <Tag className="w-3.5 h-3.5 text-slate-300 mt-0.5" />
              <div>
                <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                  Entity ID
                </div>
                <div className="text-sm text-slate-800 font-mono">
                  {entry.entityId}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Execution details */}
        <ExecutionDetails details={entry.details} />

        {/* Similar entries */}
        {similarEntries.length > 0 && !isResolved && (
          <div className="p-5 border-b border-slate-100">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
              Similar Entries
              <span className="ml-1.5 text-slate-300 normal-case">
                ({similarEntries.length})
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              These entries share the same action and entity type. You can
              resolve them all at once.
            </p>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {similarEntries.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 rounded px-2.5 py-1.5"
                >
                  <span className="font-medium text-slate-700">
                    {e.actor}
                  </span>
                  <span className="text-slate-400">&middot;</span>
                  <span>{formatDate(e.createdAt)}</span>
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
                <div className="text-sm text-slate-600">Logged</div>
                <div className="text-xs text-slate-400">
                  {formatDate(entry.createdAt)}
                </div>
              </div>
            </div>
            {entry.resolvedAt && (
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="w-3 h-3 text-green-500" />
                </div>
                <div>
                  <div className="text-sm text-slate-600">Resolved</div>
                  <div className="text-xs text-slate-400">
                    {formatDate(entry.resolvedAt)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function ExecutionDetails({ details }: { details: Record<string, unknown> | null }) {
  const parsed = safeParseJson(details);
  if (!parsed || Object.keys(parsed).length === 0) return null;

  const runId = parsed.runId != null ? String(parsed.runId) : null;
  const duration =
    parsed.durationSeconds != null ? Number(parsed.durationSeconds) : null;
  const error = parsed.error != null ? String(parsed.error) : null;
  const otherKeys = Object.entries(parsed).filter(
    ([k]) => !["runId", "durationSeconds", "error"].includes(k)
  );

  return (
    <div className="p-5 border-b border-slate-100">
      <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
        Execution Details
      </div>
      <div className="space-y-3">
        {runId && (
          <div className="flex items-start gap-2">
            <FileText className="w-3.5 h-3.5 text-slate-300 mt-0.5" />
            <div>
              <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                Run ID
              </div>
              <div className="text-sm text-slate-800 font-mono">{runId}</div>
            </div>
          </div>
        )}
        {duration != null && (
          <div className="flex items-start gap-2">
            <Clock className="w-3.5 h-3.5 text-slate-300 mt-0.5" />
            <div>
              <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                Duration
              </div>
              <div className="text-sm text-slate-800">
                {formatDuration(duration)}
              </div>
            </div>
          </div>
        )}
        {error && (
          <div className="bg-red-50 border border-red-100 rounded-lg p-3">
            <div className="text-[10px] font-medium text-red-400 uppercase tracking-wider mb-1">
              Error
            </div>
            <div className="text-sm text-red-700">{error}</div>
          </div>
        )}
        {otherKeys.map(([key, value]) => (
          <div key={key} className="flex items-start gap-2">
            <Tag className="w-3.5 h-3.5 text-slate-300 mt-0.5" />
            <div>
              <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                {formatKey(key)}
              </div>
              <div className="text-sm text-slate-800">
                {typeof value === "object"
                  ? JSON.stringify(value)
                  : String(value)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
