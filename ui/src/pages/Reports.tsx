import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Report, ApiListResponse } from "@sem-agency/shared";
import {
  BarChart3,
  FileText,
  ChevronRight,
  X,
  Clock,
  Calendar,
  Tag,
} from "lucide-react";

const typeConfig: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  weekly_health: { label: "Weekly Health", bg: "bg-green-100", text: "text-green-700" },
  weekly_performance: { label: "Weekly Performance", bg: "bg-blue-100", text: "text-blue-700" },
  monthly: { label: "Monthly Report", bg: "bg-purple-100", text: "text-purple-700" },
  full_audit: { label: "Full Audit", bg: "bg-orange-100", text: "text-orange-700" },
};

function safeParseJson(val: unknown): Record<string, unknown> | null {
  if (!val) return null;
  if (typeof val === "object" && !Array.isArray(val)) return val as Record<string, unknown>;
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      if (typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch { /* ignore */ }
  }
  return null;
}

function formatMetricValue(value: unknown): string {
  if (value == null) return "-";
  if (typeof value === "number") return value.toLocaleString();
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function formatKey(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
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

export function Reports() {
  const { siteId } = useParams<{ siteId: string }>();
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);

  const { data: res } = useQuery({
    queryKey: ["reports", siteId],
    queryFn: () =>
      api.get<ApiListResponse<Report>>(`/sites/${siteId}/reports`),
    enabled: !!siteId,
  });

  const reports = res?.data || [];
  const trayOpen = selectedReport !== null;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
          <p className="text-sm text-slate-500 mt-1">
            {reports.length} report{reports.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {reports.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
          <BarChart3 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-slate-500">No reports yet</p>
          <p className="text-sm text-slate-400 mt-1">
            The Analytics agent generates weekly and monthly reports
            automatically
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {reports.map((report) => {
            const type = typeConfig[report.reportType] || {
              label: report.reportType,
              bg: "bg-slate-100",
              text: "text-slate-600",
            };
            const isSelected = selectedReport?.id === report.id;

            return (
              <button
                key={report.id}
                onClick={() => setSelectedReport(report)}
                className={`w-full text-left bg-white rounded-lg border p-4 flex items-center gap-4 transition-all hover:shadow-md hover:border-slate-300 group cursor-pointer ${
                  isSelected
                    ? "border-blue-400 ring-2 ring-blue-100 shadow-md"
                    : "border-slate-200"
                }`}
              >
                <div className="shrink-0">
                  <FileText className="w-5 h-5 text-blue-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-medium text-slate-900 truncate">
                      {type.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span>{report.reportDate}</span>
                    <span>{formatDate(report.createdAt)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${type.bg} ${type.text}`}
                  >
                    {type.label}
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
          onClick={() => setSelectedReport(null)}
        />
      )}

      {/* Slide-out detail tray */}
      <div
        className={`fixed top-0 right-0 h-full w-[520px] max-w-[calc(100vw-80px)] bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out ${
          trayOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {selectedReport && (
          <ReportDetailTray
            report={selectedReport}
            onClose={() => setSelectedReport(null)}
          />
        )}
      </div>
    </div>
  );
}

function ReportDetailTray({
  report,
  onClose,
}: {
  report: Report;
  onClose: () => void;
}) {
  const type = typeConfig[report.reportType] || {
    label: report.reportType,
    bg: "bg-slate-100",
    text: "text-slate-600",
  };

  return (
    <>
      {/* Header */}
      <div className="flex items-start justify-between p-5 border-b border-slate-200">
        <div className="flex-1 min-w-0 pr-4">
          <div className="flex items-center gap-2 mb-2">
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${type.bg} ${type.text}`}
            >
              {type.label}
            </span>
          </div>
          <h2 className="text-lg font-semibold text-slate-900 leading-snug">
            {type.label}
          </h2>
          <p className="text-sm text-slate-500 mt-1">{report.reportDate}</p>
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
        {/* Meta */}
        <div className="p-5 border-b border-slate-100">
          <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
            Details
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-start gap-2">
              <Tag className="w-3.5 h-3.5 text-slate-300 mt-0.5" />
              <div>
                <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                  Type
                </div>
                <div className="text-sm text-slate-800">{type.label}</div>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Calendar className="w-3.5 h-3.5 text-slate-300 mt-0.5" />
              <div>
                <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                  Report Date
                </div>
                <div className="text-sm text-slate-800">{report.reportDate}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Metrics */}
        <MetricsSection metrics={report.metrics} />

        {/* Report content */}
        {report.content && (
          <div className="p-5 border-b border-slate-100">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
              Content
            </div>
            <div className="prose prose-sm max-w-none text-slate-600 whitespace-pre-wrap leading-relaxed">
              {report.content}
            </div>
          </div>
        )}

        {/* Timeline */}
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
            Timeline
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
              <Clock className="w-3 h-3 text-slate-400" />
            </div>
            <div>
              <div className="text-sm text-slate-600">Generated</div>
              <div className="text-xs text-slate-400">
                {formatDate(report.createdAt)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function MetricsSection({ metrics }: { metrics: unknown }) {
  const parsed = safeParseJson(metrics);
  if (!parsed || Object.keys(parsed).length === 0) return null;

  return (
    <div className="p-5 border-b border-slate-100">
      <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
        Metrics
      </div>
      <div className="grid grid-cols-2 gap-3">
        {Object.entries(parsed).map(([key, value]) => (
          <div
            key={key}
            className="bg-slate-50 rounded-lg p-3 border border-slate-100"
          >
            <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">
              {formatKey(key)}
            </div>
            <div className="text-sm font-semibold text-slate-800">
              {formatMetricValue(value)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
