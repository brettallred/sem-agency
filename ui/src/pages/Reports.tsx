import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Report, ApiListResponse } from "@sem-agency/shared";
import { BarChart3, FileText } from "lucide-react";

const typeLabels: Record<string, string> = {
  weekly_health: "Weekly Health",
  weekly_performance: "Weekly Performance",
  monthly: "Monthly Report",
  full_audit: "Full Audit",
};

export function Reports() {
  const { siteId } = useParams<{ siteId: string }>();

  const { data: res } = useQuery({
    queryKey: ["reports", siteId],
    queryFn: () =>
      api.get<ApiListResponse<Report>>(`/sites/${siteId}/reports`),
    enabled: !!siteId,
  });

  const reports = res?.data || [];

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Reports</h1>

      {reports.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
          <BarChart3 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-slate-500">No reports yet</p>
          <p className="text-sm text-slate-400 mt-1">
            The Analytics agent generates weekly and monthly reports automatically
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <details
              key={report.id}
              className="bg-white rounded-lg border border-slate-200"
            >
              <summary className="p-4 cursor-pointer flex items-center gap-3 hover:bg-slate-50">
                <FileText className="w-4 h-4 text-blue-500" />
                <span className="font-medium text-sm text-slate-900">
                  {typeLabels[report.reportType] || report.reportType}
                </span>
                <span className="text-xs text-slate-400">
                  {report.reportDate}
                </span>
              </summary>
              <div className="px-4 pb-4 border-t border-slate-100 pt-3">
                <div className="prose prose-sm max-w-none text-slate-600 whitespace-pre-wrap">
                  {report.content}
                </div>
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
