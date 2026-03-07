import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { pipelineApi } from "../api/pipeline";
import { ArrowLeft, ChevronRight } from "lucide-react";
import type { PipelineState } from "@sem-agency/shared";

const STATE_LABELS: Record<string, string> = {
  proposed: "Proposed",
  approved: "Approved",
  in_writing: "In Writing",
  in_review: "In Review",
  revision_needed: "Revision Needed",
  cmo_review: "Your Review",
  ready_to_publish: "Ready to Publish",
  published: "Published",
  rejected: "Rejected",
};

const STATE_COLORS: Record<string, string> = {
  proposed: "bg-slate-100 text-slate-700",
  approved: "bg-blue-100 text-blue-700",
  in_writing: "bg-yellow-100 text-yellow-700",
  in_review: "bg-purple-100 text-purple-700",
  revision_needed: "bg-red-100 text-red-700",
  cmo_review: "bg-orange-100 text-orange-700",
  ready_to_publish: "bg-green-100 text-green-700",
  published: "bg-green-200 text-green-800",
  rejected: "bg-red-200 text-red-800",
};

const TRANSITIONS: Partial<Record<PipelineState, { label: string; next: PipelineState }[]>> = {
  proposed: [{ label: "Approve", next: "approved" }],
  cmo_review: [
    { label: "Approve for Publishing", next: "ready_to_publish" },
    { label: "Request Revision", next: "revision_needed" },
    { label: "Reject", next: "rejected" },
  ],
  ready_to_publish: [{ label: "Publish", next: "published" }],
};

export function PipelineDetail() {
  const { siteId, itemId } = useParams<{ siteId: string; itemId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: res } = useQuery({
    queryKey: ["pipeline-item", siteId, itemId],
    queryFn: () => pipelineApi.get(siteId!, itemId!),
    enabled: !!siteId && !!itemId,
  });

  const updateState = useMutation({
    mutationFn: (state: PipelineState) =>
      pipelineApi.update(siteId!, itemId!, { currentState: state }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pipeline-item", siteId, itemId] });
      queryClient.invalidateQueries({ queryKey: ["pipeline", siteId] });
    },
  });

  const item = res?.data;
  if (!item) return <div className="text-slate-400">Loading...</div>;

  const transitions = TRANSITIONS[item.currentState] || [];
  const secondaryKeywords = safeParseJson(item.secondaryKeywords, []);
  const briefData = safeParseJson(item.briefData, null);
  const draftData = safeParseJson(item.draftData, null);
  const reviewData = safeParseJson(item.reviewData, null);

  return (
    <div className="max-w-4xl">
      <button
        onClick={() => navigate(`/site/${siteId}/pipeline`)}
        className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Pipeline
      </button>

      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{item.title}</h1>
          <div className="flex items-center gap-3 mt-2">
            <span className={`text-xs font-medium px-2 py-1 rounded ${STATE_COLORS[item.currentState]}`}>
              {STATE_LABELS[item.currentState]}
            </span>
            <span className="text-sm text-slate-500">{item.contentType?.replace(/_/g, " ")}</span>
            {item.topicCluster && (
              <span className="text-sm text-slate-400">#{item.topicCluster}</span>
            )}
          </div>
        </div>

        {/* Action buttons */}
        {transitions.length > 0 && (
          <div className="flex gap-2">
            {transitions.map((t) => (
              <button
                key={t.next}
                onClick={() => updateState.mutate(t.next)}
                disabled={updateState.isPending}
                className={`flex items-center gap-1 px-4 py-2 text-sm rounded-md ${
                  t.next === "rejected" || t.next === "revision_needed"
                    ? "border border-slate-300 text-slate-700 hover:bg-slate-50"
                    : "bg-blue-600 text-white hover:bg-blue-700"
                } disabled:opacity-50`}
              >
                {t.label} <ChevronRight className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-6">
        {/* Keywords & metadata */}
        <Section title="Brief Details">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <Field label="Primary Keyword" value={item.primaryKeyword} />
            <Field label="Search Intent" value={item.searchIntent} />
            <Field label="Buyer Journey Stage" value={item.buyerJourneyStage} />
            <Field label="Priority Score" value={String(item.priorityScore)} />
            <Field label="Target Publish Date" value={item.targetPublishDate || "Not set"} />
            <Field label="Revision Count" value={String(item.revisionCount)} />
          </div>
          {secondaryKeywords.length > 0 && (
            <div className="mt-3">
              <div className="text-xs font-medium text-slate-500 mb-1">Secondary Keywords</div>
              <div className="flex flex-wrap gap-1">
                {secondaryKeywords.map((kw: string, i: number) => (
                  <span key={i} className="text-xs px-2 py-0.5 bg-slate-100 rounded">
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}
        </Section>

        {/* Brief data */}
        {briefData && (
          <Section title="Brief Data">
            <JsonBlock data={briefData} />
          </Section>
        )}

        {/* Draft */}
        {draftData && (
          <Section title="Draft">
            {draftData.content ? (
              <div className="prose prose-sm max-w-none text-slate-700 whitespace-pre-wrap">
                {draftData.content}
              </div>
            ) : (
              <JsonBlock data={draftData} />
            )}
          </Section>
        )}

        {/* Review */}
        {reviewData && (
          <Section title="Review">
            {reviewData.decision && (
              <div className="mb-3">
                <span className={`text-sm font-medium px-2 py-1 rounded ${
                  reviewData.decision === "cmo_approval"
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-700"
                }`}>
                  {reviewData.decision}
                </span>
                {reviewData.qualityScore && (
                  <span className="ml-3 text-sm text-slate-500">
                    Quality: {reviewData.qualityScore}/10
                  </span>
                )}
              </div>
            )}
            {reviewData.feedback && (
              <div className="text-sm text-slate-600 whitespace-pre-wrap mb-3">
                {reviewData.feedback}
              </div>
            )}
            <JsonBlock data={reviewData} />
          </Section>
        )}

        {/* Published URL */}
        {item.publishedUrl && (
          <Section title="Published">
            <a
              href={item.publishedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline text-sm"
            >
              {item.publishedUrl}
            </a>
          </Section>
        )}

        {/* Timestamps */}
        <Section title="Timeline">
          <div className="space-y-1 text-sm text-slate-500">
            {item.proposedAt && <div>Proposed: {new Date(item.proposedAt).toLocaleString()}</div>}
            {item.approvedAt && <div>Approved: {new Date(item.approvedAt).toLocaleString()}</div>}
            {item.writingStartedAt && <div>Writing started: {new Date(item.writingStartedAt).toLocaleString()}</div>}
            {item.reviewStartedAt && <div>Review started: {new Date(item.reviewStartedAt).toLocaleString()}</div>}
            {item.cmoReviewAt && <div>CMO review: {new Date(item.cmoReviewAt).toLocaleString()}</div>}
            {item.publishedAt && <div>Published: {new Date(item.publishedAt).toLocaleString()}</div>}
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-5">
      <h2 className="font-semibold text-slate-900 mb-3">{title}</h2>
      {children}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="text-slate-900">{value}</div>
    </div>
  );
}

function JsonBlock({ data }: { data: any }) {
  return (
    <pre className="text-xs bg-slate-50 rounded p-3 overflow-auto max-h-64 text-slate-600">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

function safeParseJson(val: any, fallback: any) {
  if (!val) return fallback;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}
