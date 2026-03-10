import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type {
  LinkProspect,
  OutreachCampaign,
  ApiListResponse,
} from "@sem-agency/shared";
import {
  Link2,
  Mail,
  ChevronRight,
  X,
  Globe,
  BarChart3,
  Star,
  User,
  AtSign,
  Clock,
  FileText,
  Send,
  Reply,
  CalendarClock,
} from "lucide-react";

const prospectStateConfig: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  discovered: { label: "Discovered", bg: "bg-slate-100", text: "text-slate-600" },
  qualified: { label: "Qualified", bg: "bg-blue-100", text: "text-blue-700" },
  outreach_drafted: { label: "Outreach Drafted", bg: "bg-purple-100", text: "text-purple-700" },
  cmo_approved: { label: "Approved", bg: "bg-green-100", text: "text-green-700" },
  sent: { label: "Sent", bg: "bg-yellow-100", text: "text-yellow-700" },
  follow_up: { label: "Follow Up", bg: "bg-orange-100", text: "text-orange-700" },
  won: { label: "Won", bg: "bg-green-200", text: "text-green-800" },
  lost: { label: "Lost", bg: "bg-red-100", text: "text-red-700" },
};

const outreachStateConfig: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  drafted: { label: "Drafted", bg: "bg-slate-100", text: "text-slate-600" },
  approved: { label: "Approved", bg: "bg-blue-100", text: "text-blue-700" },
  sent: { label: "Sent", bg: "bg-yellow-100", text: "text-yellow-700" },
  replied: { label: "Replied", bg: "bg-green-100", text: "text-green-700" },
  follow_up: { label: "Follow Up", bg: "bg-orange-100", text: "text-orange-700" },
  won: { label: "Won", bg: "bg-green-200", text: "text-green-800" },
  lost: { label: "Lost", bg: "bg-red-100", text: "text-red-700" },
};

type SelectedItem =
  | { type: "prospect"; data: LinkProspect }
  | { type: "outreach"; data: OutreachCampaign };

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

export function LinkBuilding() {
  const { siteId } = useParams<{ siteId: string }>();
  const [selected, setSelected] = useState<SelectedItem | null>(null);

  const { data: prospectsRes } = useQuery({
    queryKey: ["prospects", siteId],
    queryFn: () =>
      api.get<ApiListResponse<LinkProspect>>(
        `/sites/${siteId}/links/prospects`
      ),
    enabled: !!siteId,
  });

  const { data: outreachRes } = useQuery({
    queryKey: ["outreach", siteId],
    queryFn: () =>
      api.get<ApiListResponse<OutreachCampaign>>(
        `/sites/${siteId}/links/outreach`
      ),
    enabled: !!siteId,
  });

  const prospects = prospectsRes?.data || [];
  const outreach = outreachRes?.data || [];
  const trayOpen = selected !== null;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Link Building</h1>
          <p className="text-sm text-slate-500 mt-1">
            {prospects.length} prospect{prospects.length !== 1 ? "s" : ""} &middot;{" "}
            {outreach.length} outreach campaign{outreach.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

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
              {prospects.map((p) => {
                const state = prospectStateConfig[p.state] || prospectStateConfig.discovered;
                const isSelected = selected?.type === "prospect" && selected.data.id === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelected({ type: "prospect", data: p })}
                    className={`w-full text-left bg-white rounded-lg border p-3 flex items-center gap-3 transition-all hover:shadow-md hover:border-slate-300 group cursor-pointer ${
                      isSelected
                        ? "border-blue-400 ring-2 ring-blue-100 shadow-md"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-medium text-sm text-slate-900 truncate">
                          {p.domain}
                        </span>
                      </div>
                      <div className="flex gap-4 text-xs text-slate-400">
                        {p.domainRating != null && <span>DR {p.domainRating}</span>}
                        {p.opportunityScore != null && (
                          <span>Score {p.opportunityScore}</span>
                        )}
                        <span>{formatDate(p.createdAt)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${state.bg} ${state.text}`}
                      >
                        {state.label}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
                    </div>
                  </button>
                );
              })}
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
              {outreach.map((c) => {
                const state = outreachStateConfig[c.state] || outreachStateConfig.drafted;
                const isSelected = selected?.type === "outreach" && selected.data.id === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelected({ type: "outreach", data: c })}
                    className={`w-full text-left bg-white rounded-lg border p-3 flex items-center gap-3 transition-all hover:shadow-md hover:border-slate-300 group cursor-pointer ${
                      isSelected
                        ? "border-blue-400 ring-2 ring-blue-100 shadow-md"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-medium text-sm text-slate-900 truncate">
                          {c.prospectDomain}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {c.subjectLine}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${state.bg} ${state.text}`}
                      >
                        {state.label}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Backdrop */}
      {trayOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-40 transition-opacity"
          onClick={() => setSelected(null)}
        />
      )}

      {/* Slide-out detail tray */}
      <div
        className={`fixed top-0 right-0 h-full w-[520px] max-w-[calc(100vw-80px)] bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out ${
          trayOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {selected?.type === "prospect" && (
          <ProspectDetailTray
            prospect={selected.data}
            onClose={() => setSelected(null)}
          />
        )}
        {selected?.type === "outreach" && (
          <OutreachDetailTray
            campaign={selected.data}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </div>
  );
}

function ProspectDetailTray({
  prospect,
  onClose,
}: {
  prospect: LinkProspect;
  onClose: () => void;
}) {
  const state = prospectStateConfig[prospect.state] || prospectStateConfig.discovered;

  return (
    <>
      {/* Header */}
      <div className="flex items-start justify-between p-5 border-b border-slate-200">
        <div className="flex-1 min-w-0 pr-4">
          <div className="flex items-center gap-2 mb-2">
            <Link2 className="w-4 h-4 text-slate-400" />
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${state.bg} ${state.text}`}
            >
              {state.label}
            </span>
          </div>
          <h2 className="text-lg font-semibold text-slate-900 leading-snug">
            {prospect.domain}
          </h2>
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
        {/* Metrics */}
        <div className="p-5 border-b border-slate-100">
          <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
            Metrics
          </div>
          <div className="grid grid-cols-2 gap-4">
            <MetricCard
              icon={BarChart3}
              label="Domain Rating"
              value={prospect.domainRating != null ? String(prospect.domainRating) : "-"}
            />
            <MetricCard
              icon={Globe}
              label="Monthly Traffic"
              value={
                prospect.monthlyTraffic != null
                  ? prospect.monthlyTraffic.toLocaleString()
                  : "-"
              }
            />
            <MetricCard
              icon={Star}
              label="Relevance Score"
              value={prospect.relevanceScore != null ? String(prospect.relevanceScore) : "-"}
            />
            <MetricCard
              icon={BarChart3}
              label="Opportunity Score"
              value={
                prospect.opportunityScore != null
                  ? String(prospect.opportunityScore)
                  : "-"
              }
            />
          </div>
        </div>

        {/* Contact info */}
        {(prospect.contactName || prospect.contactEmail) && (
          <div className="p-5 border-b border-slate-100">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
              Contact
            </div>
            <div className="space-y-2">
              {prospect.contactName && (
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-slate-300" />
                  <span className="text-sm text-slate-700">{prospect.contactName}</span>
                </div>
              )}
              {prospect.contactEmail && (
                <div className="flex items-center gap-2">
                  <AtSign className="w-3.5 h-3.5 text-slate-300" />
                  <span className="text-sm text-slate-700">{prospect.contactEmail}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Notes */}
        {prospect.notes && (
          <div className="p-5 border-b border-slate-100">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
              Notes
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-lg p-4 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {prospect.notes}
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
              <div className="text-sm text-slate-600">Discovered</div>
              <div className="text-xs text-slate-400">
                {formatDate(prospect.createdAt)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function OutreachDetailTray({
  campaign,
  onClose,
}: {
  campaign: OutreachCampaign;
  onClose: () => void;
}) {
  const state = outreachStateConfig[campaign.state] || outreachStateConfig.drafted;

  return (
    <>
      {/* Header */}
      <div className="flex items-start justify-between p-5 border-b border-slate-200">
        <div className="flex-1 min-w-0 pr-4">
          <div className="flex items-center gap-2 mb-2">
            <Mail className="w-4 h-4 text-slate-400" />
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${state.bg} ${state.text}`}
            >
              {state.label}
            </span>
            <span className="text-xs text-slate-400">
              Sequence #{campaign.sequenceNumber}
            </span>
          </div>
          <h2 className="text-lg font-semibold text-slate-900 leading-snug">
            {campaign.prospectDomain}
          </h2>
          <p className="text-sm text-slate-500 mt-1">{campaign.subjectLine}</p>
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
        {/* Email details */}
        {campaign.toAddress && (
          <div className="p-5 border-b border-slate-100">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
              Recipient
            </div>
            <div className="flex items-center gap-2">
              <AtSign className="w-3.5 h-3.5 text-slate-300" />
              <span className="text-sm text-slate-700">{campaign.toAddress}</span>
            </div>
          </div>
        )}

        {/* Email body */}
        {campaign.emailBody && (
          <div className="p-5 border-b border-slate-100">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
              Email Body
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-lg p-4 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {campaign.emailBody}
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
                <FileText className="w-3 h-3 text-slate-400" />
              </div>
              <div>
                <div className="text-sm text-slate-600">Created</div>
                <div className="text-xs text-slate-400">
                  {formatDate(campaign.createdAt)}
                </div>
              </div>
            </div>
            {campaign.sentAt && (
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-yellow-100 flex items-center justify-center shrink-0 mt-0.5">
                  <Send className="w-3 h-3 text-yellow-500" />
                </div>
                <div>
                  <div className="text-sm text-slate-600">Sent</div>
                  <div className="text-xs text-slate-400">
                    {formatDate(campaign.sentAt)}
                  </div>
                </div>
              </div>
            )}
            {campaign.repliedAt && (
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center shrink-0 mt-0.5">
                  <Reply className="w-3 h-3 text-green-500" />
                </div>
                <div>
                  <div className="text-sm text-slate-600">Replied</div>
                  <div className="text-xs text-slate-400">
                    {formatDate(campaign.repliedAt)}
                  </div>
                </div>
              </div>
            )}
            {campaign.followUpDueAt && (
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center shrink-0 mt-0.5">
                  <CalendarClock className="w-3 h-3 text-orange-500" />
                </div>
                <div>
                  <div className="text-sm text-slate-600">Follow-up due</div>
                  <div className="text-xs text-slate-400">
                    {formatDate(campaign.followUpDueAt)}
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

function MetricCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
      <div className="flex items-center gap-1.5 mb-1">
        <Icon className="w-3 h-3 text-slate-400" />
        <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
          {label}
        </span>
      </div>
      <div className="text-lg font-semibold text-slate-800">{value}</div>
    </div>
  );
}
