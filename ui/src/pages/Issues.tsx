import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { TechnicalIssue, ApiListResponse } from "@sem-agency/shared";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

const severityColors: Record<string, string> = {
  critical: "bg-red-100 text-red-700",
  high: "bg-orange-100 text-orange-700",
  medium: "bg-yellow-100 text-yellow-700",
  low: "bg-slate-100 text-slate-600",
};

export function Issues() {
  const { siteId } = useParams<{ siteId: string }>();

  const { data: res } = useQuery({
    queryKey: ["issues", siteId],
    queryFn: () =>
      api.get<ApiListResponse<TechnicalIssue>>(`/sites/${siteId}/issues`),
    enabled: !!siteId,
  });

  const issues = res?.data || [];
  const open = issues.filter((i) => i.status === "open" || i.status === "in_progress");
  const resolved = issues.filter((i) => i.status === "resolved");

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-6">
        Technical SEO Issues
      </h1>

      <div className="space-y-3">
        {open.length === 0 && resolved.length === 0 ? (
          <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
            <CheckCircle2 className="w-8 h-8 text-green-400 mx-auto mb-2" />
            <p className="text-slate-500">No issues detected yet</p>
            <p className="text-sm text-slate-400 mt-1">
              The Technical SEO agent will populate this when it runs health checks
            </p>
          </div>
        ) : (
          <>
            {open.map((issue) => (
              <div
                key={issue.id}
                className="bg-white rounded-lg border border-slate-200 p-4 flex items-start gap-4"
              >
                <AlertTriangle className="w-5 h-5 text-orange-500 mt-0.5 shrink-0" />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-slate-900">
                      {issue.issue}
                    </span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        severityColors[issue.severity]
                      }`}
                    >
                      {issue.severity}
                    </span>
                  </div>
                  <div className="text-sm text-slate-500">{issue.category}</div>
                  {issue.recommendation && (
                    <div className="text-sm text-slate-600 mt-2">
                      {issue.recommendation}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {resolved.length > 0 && (
              <details className="mt-4">
                <summary className="text-sm text-slate-500 cursor-pointer">
                  {resolved.length} resolved issues
                </summary>
                <div className="space-y-2 mt-2">
                  {resolved.map((issue) => (
                    <div
                      key={issue.id}
                      className="bg-slate-50 rounded p-3 text-sm text-slate-500 line-through"
                    >
                      {issue.issue}
                    </div>
                  ))}
                </div>
              </details>
            )}
          </>
        )}
      </div>
    </div>
  );
}
