import { useState, useCallback, useRef, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { pipelineApi } from "../api/pipeline";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import { useDroppable } from "@dnd-kit/core";
import { useDraggable } from "@dnd-kit/core";
import {
  Plus,
  X,
  ChevronRight,
  FileText,
  Clock,
  Tag,
  Target,
  BarChart3,
  Calendar,
  RotateCcw,
  ExternalLink,
  Search,
} from "lucide-react";
import type { PipelineItem, PipelineState } from "@sem-agency/shared";

// --- Column definitions with richer styling ---
const COLUMNS: {
  key: PipelineState;
  label: string;
  accent: string;
  bg: string;
  badge: string;
  dropHighlight: string;
}[] = [
  {
    key: "proposed",
    label: "Proposed",
    accent: "#94a3b8",
    bg: "bg-slate-50/80",
    badge: "bg-slate-200 text-slate-700",
    dropHighlight: "ring-slate-400",
  },
  {
    key: "approved",
    label: "Approved",
    accent: "#3b82f6",
    bg: "bg-blue-50/60",
    badge: "bg-blue-100 text-blue-700",
    dropHighlight: "ring-blue-400",
  },
  {
    key: "in_writing",
    label: "Writing",
    accent: "#eab308",
    bg: "bg-amber-50/60",
    badge: "bg-amber-100 text-amber-700",
    dropHighlight: "ring-amber-400",
  },
  {
    key: "in_review",
    label: "Review",
    accent: "#a855f7",
    bg: "bg-purple-50/60",
    badge: "bg-purple-100 text-purple-700",
    dropHighlight: "ring-purple-400",
  },
  {
    key: "cmo_review",
    label: "Your Review",
    accent: "#f97316",
    bg: "bg-orange-50/60",
    badge: "bg-orange-100 text-orange-700",
    dropHighlight: "ring-orange-400",
  },
  {
    key: "ready_to_publish",
    label: "Ready",
    accent: "#22c55e",
    bg: "bg-emerald-50/60",
    badge: "bg-emerald-100 text-emerald-700",
    dropHighlight: "ring-emerald-400",
  },
  {
    key: "published",
    label: "Published",
    accent: "#14b8a6",
    bg: "bg-teal-50/60",
    badge: "bg-teal-200 text-teal-800",
    dropHighlight: "ring-teal-400",
  },
];

// Valid drag transitions
const VALID_TRANSITIONS: Record<string, PipelineState[]> = {
  proposed: ["approved"],
  approved: ["in_writing"],
  in_writing: ["in_review"],
  in_review: ["cmo_review", "revision_needed"],
  revision_needed: ["in_review", "in_writing"],
  cmo_review: ["ready_to_publish", "revision_needed", "rejected"],
  ready_to_publish: ["published"],
};

const DETAIL_TRANSITIONS: Partial<
  Record<PipelineState, { label: string; next: PipelineState; variant: "primary" | "secondary" | "danger" }[]>
> = {
  proposed: [{ label: "Approve", next: "approved", variant: "primary" }],
  cmo_review: [
    { label: "Approve for Publishing", next: "ready_to_publish", variant: "primary" },
    { label: "Request Revision", next: "revision_needed", variant: "secondary" },
    { label: "Reject", next: "rejected", variant: "danger" },
  ],
  ready_to_publish: [{ label: "Publish", next: "published", variant: "primary" }],
};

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
  proposed: "bg-slate-200 text-slate-700",
  approved: "bg-blue-100 text-blue-700",
  in_writing: "bg-amber-100 text-amber-700",
  in_review: "bg-purple-100 text-purple-700",
  revision_needed: "bg-red-100 text-red-700",
  cmo_review: "bg-orange-100 text-orange-700",
  ready_to_publish: "bg-emerald-100 text-emerald-700",
  published: "bg-teal-200 text-teal-800",
  rejected: "bg-red-200 text-red-800",
};

export function Pipeline() {
  const { siteId } = useParams<{ siteId: string }>();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const { data: res } = useQuery({
    queryKey: ["pipeline", siteId],
    queryFn: () => pipelineApi.list(siteId!),
    enabled: !!siteId,
  });

  const { data: detailRes } = useQuery({
    queryKey: ["pipeline-item", siteId, selectedItemId],
    queryFn: () => pipelineApi.get(siteId!, selectedItemId!),
    enabled: !!siteId && !!selectedItemId,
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
      if (selectedItemId) {
        queryClient.invalidateQueries({
          queryKey: ["pipeline-item", siteId, selectedItemId],
        });
      }
    },
  });

  const items: PipelineItem[] = res?.data || [];
  const activeItem = activeId ? items.find((i) => i.id === activeId) : null;
  const detailItem = detailRes?.data || null;

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  }, []);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    const overId = event.over?.id as string | undefined;
    if (overId && COLUMNS.some((c) => c.key === overId)) {
      setOverColumn(overId);
    } else {
      setOverColumn(null);
    }
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveId(null);
      setOverColumn(null);

      if (!over) return;
      const overId = over.id as string;
      const draggedItem = items.find((i) => i.id === active.id);
      if (!draggedItem) return;

      // Determine target column
      const targetColumn = COLUMNS.find((c) => c.key === overId);
      if (!targetColumn) return;

      const targetState = targetColumn.key;
      if (targetState === draggedItem.currentState) return;

      // Validate transition
      const allowed = VALID_TRANSITIONS[draggedItem.currentState];
      if (!allowed?.includes(targetState)) return;

      updateState.mutate({ itemId: draggedItem.id, state: targetState });
    },
    [items, updateState]
  );

  const handleDragCancel = useCallback(() => {
    setActiveId(null);
    setOverColumn(null);
  }, []);

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col -m-8 -mb-8">
      {/* Header bar */}
      <div className="flex items-center justify-between px-8 py-5 border-b border-slate-200 bg-white/80 backdrop-blur-sm">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Content Pipeline
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {items.length} item{items.length !== 1 ? "s" : ""} across{" "}
            {COLUMNS.filter((c) => items.some((i) => i.currentState === c.key)).length} stages
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 active:scale-[0.97] transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Brief
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <div className="px-8 py-4 bg-white border-b border-slate-200">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createBrief.mutate();
            }}
            className="flex gap-3 items-end max-w-2xl"
          >
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition"
                placeholder="Article title..."
                required
                autoFocus
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">
                Primary Keyword
              </label>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition"
                placeholder="Target keyword..."
              />
            </div>
            <button
              type="submit"
              disabled={createBrief.isPending}
              className="px-5 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50 transition"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-2 text-sm text-slate-500 hover:text-slate-900 transition"
            >
              Cancel
            </button>
          </form>
        </div>
      )}

      {/* Kanban board */}
      <div className="flex-1 overflow-auto">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <div className="flex gap-0 min-w-fit">
            {COLUMNS.map((col, idx) => {
              const colItems = items.filter((i) => i.currentState === col.key);
              return (
                <KanbanColumn
                  key={col.key}
                  column={col}
                  items={colItems}
                  isOver={overColumn === col.key}
                  isLast={idx === COLUMNS.length - 1}
                  activeItem={activeItem}
                  selectedItemId={selectedItemId}
                  onSelectItem={setSelectedItemId}
                />
              );
            })}
          </div>

          <DragOverlay dropAnimation={null}>
            {activeItem ? <DragOverlayCard item={activeItem} /> : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Detail sidebar */}
      <DetailSidebar
        item={detailItem}
        isOpen={!!selectedItemId}
        onClose={() => setSelectedItemId(null)}
        onTransition={(state) => {
          if (selectedItemId) {
            updateState.mutate({ itemId: selectedItemId, state });
          }
        }}
        isPending={updateState.isPending}
      />
    </div>
  );
}

// --- Kanban Column ---
function KanbanColumn({
  column,
  items,
  isOver,
  isLast,
  activeItem,
  selectedItemId,
  onSelectItem,
}: {
  column: (typeof COLUMNS)[number];
  items: PipelineItem[];
  isOver: boolean;
  isLast: boolean;
  activeItem: PipelineItem | null | undefined;
  selectedItemId: string | null;
  onSelectItem: (id: string) => void;
}) {
  const { setNodeRef, isOver: isDirectlyOver } = useDroppable({
    id: column.key,
  });

  const canReceive =
    activeItem && VALID_TRANSITIONS[activeItem.currentState]?.includes(column.key);
  const showDropZone = isOver && canReceive;

  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col w-[220px] min-w-[220px] transition-all duration-200 ${
        !isLast ? "border-r border-slate-200/80" : ""
      } ${showDropZone ? `bg-white/90 ${column.dropHighlight} ring-2 ring-inset` : ""}`}
    >
      {/* Column header */}
      <div className="px-3 pt-4 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: column.accent }}
          />
          <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
            {column.label}
          </span>
        </div>
        <span
          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${column.badge}`}
        >
          {items.length}
        </span>
      </div>

      {/* Cards */}
      <div className="px-2 pb-3 space-y-1.5">
        {items.map((item) => (
          <DraggableCard
            key={item.id}
            item={item}
            isSelected={item.id === selectedItemId}
            onClick={() => onSelectItem(item.id)}
          />
        ))}
        {items.length === 0 && !showDropZone && (
          <div className="text-[11px] text-slate-300 text-center py-8 select-none">
            No items
          </div>
        )}
        {showDropZone && (
          <div className="border-2 border-dashed border-slate-300 rounded-lg h-16 flex items-center justify-center">
            <span className="text-[11px] text-slate-400 font-medium">
              Drop here
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Draggable Card ---
function DraggableCard({
  item,
  isSelected,
  onClick,
}: {
  item: PipelineItem;
  isSelected: boolean;
  onClick: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: item.id });

  const style = transform
    ? {
        transform: `translate(${transform.x}px, ${transform.y}px)`,
      }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`group relative bg-white rounded-lg border text-sm cursor-grab active:cursor-grabbing transition-all duration-150 ${
        isDragging
          ? "opacity-30 scale-95 border-slate-300"
          : isSelected
          ? "border-slate-900 shadow-[0_0_0_1px_rgba(15,23,42,0.9)] ring-1 ring-slate-900/10"
          : "border-slate-200 hover:border-slate-400 hover:shadow-sm"
      }`}
      onClick={onClick}
    >
      <div className="px-3 py-2.5">
        <div className="font-medium text-slate-800 leading-snug line-clamp-2 text-[13px]">
          {item.title}
        </div>
        {item.primaryKeyword && (
          <div className="flex items-center gap-1 mt-1.5">
            <Search className="w-3 h-3 text-slate-300" />
            <span className="text-[11px] text-slate-400 truncate">
              {item.primaryKeyword}
            </span>
          </div>
        )}
        {item.topicCluster && (
          <div className="mt-1">
            <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded font-medium">
              {item.topicCluster}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Drag Overlay Card (floating while dragging) ---
function DragOverlayCard({ item }: { item: PipelineItem }) {
  return (
    <div className="bg-white rounded-lg border border-slate-300 shadow-xl shadow-slate-900/10 text-sm w-[200px] rotate-[2deg]">
      <div className="px-3 py-2.5">
        <div className="font-medium text-slate-800 leading-snug line-clamp-2 text-[13px]">
          {item.title}
        </div>
        {item.primaryKeyword && (
          <div className="flex items-center gap-1 mt-1.5">
            <Search className="w-3 h-3 text-slate-300" />
            <span className="text-[11px] text-slate-400 truncate">
              {item.primaryKeyword}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Detail Sidebar ---
function DetailSidebar({
  item,
  isOpen,
  onClose,
  onTransition,
  isPending,
}: {
  item: PipelineItem | null;
  isOpen: boolean;
  onClose: () => void;
  onTransition: (state: PipelineState) => void;
  isPending: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  const transitions = item ? DETAIL_TRANSITIONS[item.currentState] || [] : [];
  const secondaryKeywords = item ? safeParseJson(item.secondaryKeywords, []) : [];
  const briefData = item ? safeParseJson(item.briefData, null) : null;
  const draftData = item ? safeParseJson(item.draftData, null) : null;
  const reviewData = item ? safeParseJson(item.reviewData, null) : null;

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-slate-900/20 backdrop-blur-[2px] z-40 transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className={`fixed top-0 right-0 h-full w-[520px] max-w-[90vw] bg-white shadow-2xl shadow-slate-900/20 z-50 flex flex-col transition-transform duration-300 ease-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {item ? (
          <>
            {/* Sidebar header */}
            <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-slate-100">
              <div className="flex-1 min-w-0 pr-4">
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                      STATE_COLORS[item.currentState]
                    }`}
                  >
                    {STATE_LABELS[item.currentState]}
                  </span>
                  {item.contentType && (
                    <span className="text-[11px] text-slate-400">
                      {item.contentType.replace(/_/g, " ")}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                  {item.title}
                </h2>
                {item.topicCluster && (
                  <div className="mt-1.5">
                    <span className="text-xs text-slate-400">
                      #{item.topicCluster}
                    </span>
                  </div>
                )}
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Actions bar */}
            {transitions.length > 0 && (
              <div className="px-6 py-3 border-b border-slate-100 flex gap-2 bg-slate-50/50">
                {transitions.map((t) => (
                  <button
                    key={t.next}
                    onClick={() => onTransition(t.next)}
                    disabled={isPending}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition disabled:opacity-50 ${
                      t.variant === "primary"
                        ? "bg-slate-900 text-white hover:bg-slate-800"
                        : t.variant === "danger"
                        ? "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"
                        : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
                    }`}
                  >
                    {t.label}
                    <ChevronRight className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto">
              <div className="px-6 py-5 space-y-5">
                {/* Meta grid */}
                <DetailSection title="Details" icon={FileText}>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                    <MetaField
                      icon={Search}
                      label="Primary Keyword"
                      value={item.primaryKeyword || "-"}
                    />
                    <MetaField
                      icon={Target}
                      label="Search Intent"
                      value={item.searchIntent || "-"}
                    />
                    <MetaField
                      icon={Tag}
                      label="Buyer Stage"
                      value={item.buyerJourneyStage || "-"}
                    />
                    <MetaField
                      icon={BarChart3}
                      label="Priority"
                      value={String(item.priorityScore ?? 0)}
                    />
                    <MetaField
                      icon={Calendar}
                      label="Target Publish"
                      value={item.targetPublishDate || "Not set"}
                    />
                    <MetaField
                      icon={RotateCcw}
                      label="Revisions"
                      value={String(item.revisionCount ?? 0)}
                    />
                  </div>
                  {secondaryKeywords.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-100">
                      <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-1.5">
                        Secondary Keywords
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {secondaryKeywords.map((kw: string, i: number) => (
                          <span
                            key={i}
                            className="text-[11px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </DetailSection>

                {/* Brief data */}
                {briefData && (
                  <DetailSection title="Brief Data" icon={FileText}>
                    <JsonBlock data={briefData} />
                  </DetailSection>
                )}

                {/* Draft */}
                {draftData && (
                  <DetailSection title="Draft" icon={FileText}>
                    {draftData.content ? (
                      <div className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
                        {draftData.content}
                      </div>
                    ) : (
                      <JsonBlock data={draftData} />
                    )}
                  </DetailSection>
                )}

                {/* Review */}
                {reviewData && (
                  <DetailSection title="Review" icon={FileText}>
                    {reviewData.decision && (
                      <div className="flex items-center gap-3 mb-3">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded ${
                            reviewData.decision === "cmo_approval"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {reviewData.decision}
                        </span>
                        {reviewData.qualityScore != null && (
                          <span className="text-xs text-slate-500">
                            Quality: {reviewData.qualityScore}/10
                          </span>
                        )}
                      </div>
                    )}
                    {reviewData.feedback && (
                      <div className="text-sm text-slate-600 whitespace-pre-wrap mb-3 leading-relaxed">
                        {reviewData.feedback}
                      </div>
                    )}
                    <JsonBlock data={reviewData} />
                  </DetailSection>
                )}

                {/* Published URL */}
                {item.publishedUrl && (
                  <DetailSection title="Published" icon={ExternalLink}>
                    <a
                      href={item.publishedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 hover:underline flex items-center gap-1"
                    >
                      {item.publishedUrl}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </DetailSection>
                )}

                {/* Timeline */}
                <DetailSection title="Timeline" icon={Clock}>
                  <div className="space-y-2">
                    {[
                      { label: "Proposed", date: item.proposedAt },
                      { label: "Approved", date: item.approvedAt },
                      { label: "Writing started", date: item.writingStartedAt },
                      { label: "Review started", date: item.reviewStartedAt },
                      { label: "CMO review", date: item.cmoReviewAt },
                      { label: "Published", date: item.publishedAt },
                    ]
                      .filter((t) => t.date)
                      .map((t) => (
                        <div
                          key={t.label}
                          className="flex items-center gap-3 text-sm"
                        >
                          <div className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                          <span className="text-slate-500 w-28 text-xs">
                            {t.label}
                          </span>
                          <span className="text-slate-700 text-xs">
                            {new Date(t.date!).toLocaleString()}
                          </span>
                        </div>
                      ))}
                  </div>
                </DetailSection>
              </div>
            </div>
          </>
        ) : isOpen ? (
          <div className="flex items-center justify-center h-full text-slate-400 text-sm">
            Loading...
          </div>
        ) : null}
      </div>
    </>
  );
}

// --- Sub-components ---
function DetailSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <Icon className="w-3.5 h-3.5 text-slate-400" />
        <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          {title}
        </h3>
      </div>
      {children}
    </div>
  );
}

function MetaField({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="w-3.5 h-3.5 text-slate-300 mt-0.5" />
      <div>
        <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
          {label}
        </div>
        <div className="text-sm text-slate-800">{value}</div>
      </div>
    </div>
  );
}

function JsonBlock({ data }: { data: unknown }) {
  return (
    <pre className="text-[11px] bg-slate-50 rounded-lg p-3 overflow-auto max-h-48 text-slate-500 leading-relaxed border border-slate-100">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

function safeParseJson(val: unknown, fallback: unknown) {
  if (!val) return fallback;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val as string);
  } catch {
    return fallback;
  }
}
