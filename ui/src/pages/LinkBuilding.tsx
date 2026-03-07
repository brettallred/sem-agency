import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { LinkProspect, OutreachCampaign, ApiListResponse } from "@sem-agency/shared";
import { Link2, Mail } from "lucide-react";

const stateColors: Record<string, string> = {
  discovered: "bg-slate-100 text-slate-600",
  qualified: "bg-blue-100 text-blue-700",
  outreach_drafted: "bg-purple-100 text-purple-700",
  cmo_approved: "bg-green-100 text-green-700",
  sent: "bg-yellow-100 text-yellow-700",
  won: "bg-green-200 text-green-800",
  lost: "bg-red-100 text-red-700",
};

export function LinkBuilding() {
  const { siteId } = useParams<{ siteId: string }>();

  const { data: prospectsRes } = useQuery({
    queryKey: ["prospects", siteId],
    queryFn: () =>
      api.get<ApiListResponse<LinkProspect>>(`/sites/${siteId}/links/prospects`),
    enabled: !!siteId,
  });

  const { data: outreachRes } = useQuery({
    queryKey: ["outreach", siteId],
    queryFn: () =>
      api.get<ApiListResponse<OutreachCampaign>>(`/sites/${siteId}/links/outreach`),
    enabled: !!siteId,
  });

  const prospects = prospectsRes?.data || [];
  const outreach = outreachRes?.data || [];

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Link Building</h1>

      <div className="grid grid-cols-2 gap-6">
        {/* Prospects */}
        <div>
          <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Link2 className="w-4 h-4" />
            Prospects ({prospects.length})
          </h2>
          {prospects.length === 0 ? (
            <div className="bg-white rounded-lg border border-slate-200 p-6 text-center text-sm text-slate-400">
              No prospects yet — Link Builder agent will discover them
            </div>
          ) : (
            <div className="space-y-2">
              {prospects.map((p) => (
                <div
                  key={p.id}
                  className="bg-white rounded-lg border border-slate-200 p-3"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-sm text-slate-900">
                      {p.domain}
                    </span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        stateColors[p.state] || "bg-slate-100"
                      }`}
                    >
                      {p.state.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="flex gap-4 text-xs text-slate-400">
                    {p.domainRating != null && <span>DR {p.domainRating}</span>}
                    {p.opportunityScore != null && (
                      <span>Score {p.opportunityScore}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Outreach */}
        <div>
          <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Mail className="w-4 h-4" />
            Outreach ({outreach.length})
          </h2>
          {outreach.length === 0 ? (
            <div className="bg-white rounded-lg border border-slate-200 p-6 text-center text-sm text-slate-400">
              No outreach campaigns yet
            </div>
          ) : (
            <div className="space-y-2">
              {outreach.map((c) => (
                <div
                  key={c.id}
                  className="bg-white rounded-lg border border-slate-200 p-3"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-sm text-slate-900">
                      {c.prospectDomain}
                    </span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        stateColors[c.state] || "bg-slate-100"
                      }`}
                    >
                      {c.state}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {c.subjectLine}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
