import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { ActivityEntry, ApiListResponse } from "@sem-agency/shared";
import { Bot, User, Settings } from "lucide-react";

const actorIcons: Record<string, React.ReactNode> = {
  agent: <Bot className="w-4 h-4 text-blue-500" />,
  user: <User className="w-4 h-4 text-green-500" />,
  system: <Settings className="w-4 h-4 text-slate-400" />,
};

export function Activity() {
  const { siteId } = useParams<{ siteId: string }>();

  const { data: res } = useQuery({
    queryKey: ["activity", siteId],
    queryFn: () =>
      api.get<ApiListResponse<ActivityEntry>>(`/sites/${siteId}/activity`),
    enabled: !!siteId,
  });

  const entries = res?.data || [];

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Activity Log</h1>

      {entries.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-8 text-center text-slate-400">
          No activity yet
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
          {entries.map((entry) => (
            <div key={entry.id} className="flex items-start gap-3 p-4">
              <div className="mt-0.5">
                {actorIcons[entry.actorType] || actorIcons.system}
              </div>
              <div className="flex-1">
                <div className="text-sm">
                  <span className="font-medium text-slate-900">
                    {entry.actor}
                  </span>{" "}
                  <span className="text-slate-500">{entry.action}</span>{" "}
                  <span className="text-slate-700">{entry.entityType}</span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {new Date(entry.createdAt).toLocaleString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
