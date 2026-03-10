import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { agentsApi } from "../api/agents";
import { ArrowLeft, Save, RotateCcw } from "lucide-react";

const MODEL_LABELS: Record<string, string> = {
  opus: "Claude Opus",
  sonnet: "Claude Sonnet",
  haiku: "Claude Haiku",
};

export function AgentDetail() {
  const { siteId, agentId } = useParams<{ siteId: string; agentId: string }>();
  const queryClient = useQueryClient();

  const { data: agentRes } = useQuery({
    queryKey: ["agent", siteId, agentId],
    queryFn: () => agentsApi.get(siteId!, agentId!),
    enabled: !!siteId && !!agentId,
  });

  const { data: promptRes } = useQuery({
    queryKey: ["agent-prompt", siteId, agentId],
    queryFn: () => agentsApi.getPrompt(siteId!, agentId!),
    enabled: !!siteId && !!agentId,
  });

  const agent = agentRes?.data;
  const basePrompt = promptRes?.data?.basePrompt ?? "";
  const savedCustomPrompt = promptRes?.data?.customPrompt ?? "";

  const [customPrompt, setCustomPrompt] = useState("");
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    if (promptRes?.data) {
      setCustomPrompt(promptRes.data.customPrompt ?? "");
    }
  }, [promptRes]);

  const isDirty = customPrompt !== (savedCustomPrompt || "");
  const hasCustom = !!savedCustomPrompt;

  const save = useMutation({
    mutationFn: () =>
      agentsApi.update(siteId!, agentId!, {
        config: customPrompt.trim()
          ? { customPrompt: customPrompt.trim() }
          : {},
      } as any),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agent-prompt", siteId, agentId] });
      queryClient.invalidateQueries({ queryKey: ["agent", siteId, agentId] });
    },
  });

  const reset = useMutation({
    mutationFn: () =>
      agentsApi.update(siteId!, agentId!, { config: {} } as any),
    onSuccess: () => {
      setCustomPrompt("");
      setConfirmingReset(false);
      queryClient.invalidateQueries({ queryKey: ["agent-prompt", siteId, agentId] });
      queryClient.invalidateQueries({ queryKey: ["agent", siteId, agentId] });
    },
  });

  if (!agent) return null;

  return (
    <div className="w-full h-[calc(100vh-4rem)] flex flex-col">
      {/* Header */}
      <div className="mb-6">
        <Link
          to={`/site/${siteId}/agents`}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-3"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Agents
        </Link>

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{agent.name}</h1>
            <p className="text-sm text-slate-500">
              {MODEL_LABELS[agent.model as string] || (agent.model as string)} &middot;{" "}
              <span className="capitalize">{agent.status}</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            {hasCustom && (
              <button
                onClick={() => {
                  if (confirmingReset) {
                    reset.mutate();
                  } else {
                    setConfirmingReset(true);
                  }
                }}
                onBlur={() => setConfirmingReset(false)}
                disabled={reset.isPending}
                className="flex items-center gap-2 px-3 py-2 text-sm text-slate-500 hover:text-red-600 transition"
              >
                <RotateCcw className="w-4 h-4" />
                {confirmingReset ? "Click again to confirm" : "Reset to Default"}
              </button>
            )}
            <button
              onClick={() => save.mutate()}
              disabled={!isDirty || save.isPending}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {save.isPending ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </div>

      {save.isSuccess && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded text-sm text-green-700">
          Prompt saved successfully.
        </div>
      )}

      {reset.isSuccess && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded text-sm text-green-700">
          Prompt reset to default.
        </div>
      )}

      {/* Side-by-side prompt editor */}
      <div className="grid grid-cols-2 gap-6 flex-1 min-h-0">
        {/* Base template (read-only) */}
        <div className="bg-white rounded-lg border border-slate-200 p-6 flex flex-col min-h-0">
          <h2 className="font-semibold text-slate-900 mb-1">Base Template</h2>
          <p className="text-sm text-slate-500 mb-4">
            The default prompt loaded from disk. Read-only.
          </p>
          <textarea
            value={basePrompt}
            readOnly
            className="w-full flex-1 px-3 py-2 border border-slate-200 rounded-md text-sm font-mono bg-slate-50 text-slate-600 resize-none min-h-0"
          />
        </div>

        {/* Custom prompt (editable) */}
        <div className="bg-white rounded-lg border border-slate-200 p-6 flex flex-col min-h-0">
          <h2 className="font-semibold text-slate-900 mb-1">Custom Prompt</h2>
          <p className="text-sm text-slate-500 mb-4">
            Replaces the base template entirely when set. Site context, task details, and credentials are always appended automatically.
          </p>
          <textarea
            value={customPrompt}
            onChange={(e) => {
              setCustomPrompt(e.target.value);
              setConfirmingReset(false);
            }}
            placeholder="Paste your full custom prompt here, or leave empty to use the base template."
            className="w-full flex-1 px-3 py-2 border border-slate-300 rounded-md text-sm font-mono resize-none min-h-0"
          />
        </div>
      </div>
    </div>
  );
}
