import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { pipelineApi } from "../api/pipeline";
import { Plus, ChevronRight } from "lucide-react";
import type { PipelineState } from "@sem-agency/shared";

const STATES: { key: PipelineState; label: string; color: string }[] = [
  { key: "proposed", label: "Proposed", color: "bg-slate-100 text-slate-700" },
  { key: "approved", label: "Approved", color: "bg-blue-100 text-blue-700" },
  { key: "in_writing", label: "Writing", color: "bg-yellow-100 text-yellow-700" },
  { key: "in_review", label: "Review", color: "bg-purple-100 text-purple-700" },
  { key: "cmo_review", label: "Your Review", color: "bg-orange-100 text-orange-700" },
  { key: "ready_to_publish", label: "Ready", color: "bg-green-100 text-green-700" },
  { key: "published", label: "Published", color: "bg-green-200 text-green-800" },
];

export function Pipeline() {
  const { siteId } = useParams<{ siteId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [keyword, setKeyword] = useState("");

  const { data: res } = useQuery({
    queryKey: ["pipeline", siteId],
    queryFn: () => pipelineApi.list(siteId!),
    enabled: !!siteId,
  });

  const createBrief = useMutation({
    mutationFn: () =>
      pipelineApi.create(siteId!, { title, primaryKeyword: keyword }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pipeline", siteId] });
      setShowForm(false);
      setTitle("");
      setKeyword("");
    },
  });

  const updateState = useMutation({
    mutationFn: ({ itemId, state }: { itemId: string; state: PipelineState }) =>
      pipelineApi.update(siteId!, itemId, { currentState: state }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pipeline", siteId] });
    },
  });

  const items = res?.data || [];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Content Pipeline</h1>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" />
          Add Brief
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createBrief.mutate();
          }}
          className="bg-white rounded-lg border border-slate-200 p-4 mb-6 flex gap-4 items-end"
        >
          <div className="flex-1">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
              required
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Primary Keyword
            </label>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700"
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => setShowForm(false)}
            className="px-4 py-2 text-sm text-slate-600"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Kanban-ish columns */}
      <div className="grid grid-cols-7 gap-3">
        {STATES.map(({ key, label, color }) => {
          const stateItems = items.filter((i) => i.currentState === key);
          return (
            <div key={key} className="min-h-[200px]">
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-medium px-2 py-1 rounded ${color}`}>
                  {label}
                </span>
                <span className="text-xs text-slate-400">{stateItems.length}</span>
              </div>
              <div className="space-y-2">
                {stateItems.map((item) => (
                  <PipelineCard
                    key={item.id}
                    item={item}
                    onClick={() => navigate(`/site/${siteId}/pipeline/${item.id}`)}
                    onApprove={() =>
                      updateState.mutate({
                        itemId: item.id,
                        state: getNextState(item.currentState),
                      })
                    }
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function getNextState(current: PipelineState): PipelineState {
  const transitions: Partial<Record<PipelineState, PipelineState>> = {
    proposed: "approved",
    cmo_review: "ready_to_publish",
    ready_to_publish: "published",
  };
  return transitions[current] || current;
}

function PipelineCard({
  item,
  onClick,
  onApprove,
}: {
  item: any;
  onClick: () => void;
  onApprove: () => void;
}) {
  const canAdvance = ["proposed", "cmo_review", "ready_to_publish"].includes(
    item.currentState
  );

  return (
    <div
      className="bg-white rounded border border-slate-200 p-3 text-sm cursor-pointer hover:border-blue-300 transition"
      onClick={onClick}
    >
      <div className="font-medium text-slate-900 mb-1 line-clamp-2">
        {item.title}
      </div>
      {item.primaryKeyword && (
        <div className="text-xs text-slate-400 mb-2 truncate">
          {item.primaryKeyword}
        </div>
      )}
      {canAdvance && (
        <button
          onClick={onApprove}
          className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800"
        >
          Advance <ChevronRight className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}
