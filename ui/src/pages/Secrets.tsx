import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { secretsApi } from "../api/secrets";
import { Key, Plus, Trash2, Eye, EyeOff } from "lucide-react";

const COMMON_KEYS = [
  { key: "AHREFS_MCP_KEY", description: "Ahrefs Remote MCP API key" },
  { key: "SERPAPI_API_KEY", description: "SerpApi key for SERP research" },
  { key: "PAGESPEED_API_KEY", description: "Google PageSpeed Insights API key" },
  { key: "GA4_PROPERTY_ID", description: "Google Analytics 4 property ID" },
  { key: "GSC_SITE_URL", description: "Google Search Console site URL" },
  { key: "BLOG_API_URL", description: "Blog API base URL" },
  { key: "BLOG_API_SECRET", description: "Blog API bearer token" },
  { key: "GEMINI_API_KEY", description: "Gemini API key for image generation" },
  { key: "R2_ACCESS_KEY_ID", description: "Cloudflare R2 access key" },
  { key: "R2_SECRET_ACCESS_KEY", description: "Cloudflare R2 secret key" },
  { key: "R2_BUCKET_NAME", description: "Cloudflare R2 bucket name" },
  { key: "GMAIL_OAUTH_TOKEN", description: "Gmail OAuth token for outreach" },
];

export function Secrets() {
  const { siteId } = useParams<{ siteId: string }>();
  const queryClient = useQueryClient();
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [customKey, setCustomKey] = useState("");
  const [customValue, setCustomValue] = useState("");

  const { data: res } = useQuery({
    queryKey: ["secrets", siteId],
    queryFn: () => secretsApi.list(siteId!),
    enabled: !!siteId,
  });

  const setSecret = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      secretsApi.set(siteId!, key, value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["secrets", siteId] });
      setEditingKey(null);
      setEditValue("");
      setShowCustom(false);
      setCustomKey("");
      setCustomValue("");
    },
  });

  const deleteSecret = useMutation({
    mutationFn: (key: string) => secretsApi.delete(siteId!, key),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["secrets", siteId] });
    },
  });

  const configuredKeys = new Set((res?.data || []).map((s) => s.key));

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-2">API Keys & Secrets</h1>
      <p className="text-sm text-slate-500 mb-6">
        Configure integration credentials for this site. Values are stored locally in the database.
      </p>

      <div className="space-y-3">
        {COMMON_KEYS.map(({ key, description }) => {
          const isConfigured = configuredKeys.has(key);
          const isEditing = editingKey === key;

          return (
            <div
              key={key}
              className="bg-white rounded-lg border border-slate-200 p-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Key className={`w-4 h-4 ${isConfigured ? "text-green-500" : "text-slate-300"}`} />
                  <div>
                    <div className="font-mono text-sm text-slate-900">{key}</div>
                    <div className="text-xs text-slate-400">{description}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isConfigured && !isEditing && (
                    <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full">
                      configured
                    </span>
                  )}
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        placeholder="Enter value..."
                        className="px-3 py-1.5 border border-slate-300 rounded text-sm w-64"
                        autoFocus
                      />
                      <button
                        onClick={() => setSecret.mutate({ key, value: editValue })}
                        disabled={!editValue || setSecret.isPending}
                        className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => { setEditingKey(null); setEditValue(""); }}
                        className="px-3 py-1.5 text-sm text-slate-500"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-1">
                      <button
                        onClick={() => setEditingKey(key)}
                        className="px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded"
                      >
                        {isConfigured ? "Update" : "Set"}
                      </button>
                      {isConfigured && (
                        <button
                          onClick={() => deleteSecret.mutate(key)}
                          className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Custom secret */}
        {showCustom ? (
          <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
            <div className="text-sm font-medium text-slate-700">Add custom secret</div>
            <div className="flex gap-3">
              <input
                type="text"
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""))}
                placeholder="KEY_NAME"
                className="px-3 py-1.5 border border-slate-300 rounded text-sm font-mono flex-1"
              />
              <input
                type="password"
                value={customValue}
                onChange={(e) => setCustomValue(e.target.value)}
                placeholder="Value"
                className="px-3 py-1.5 border border-slate-300 rounded text-sm flex-1"
              />
              <button
                onClick={() => setSecret.mutate({ key: customKey, value: customValue })}
                disabled={!customKey || !customValue}
                className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded disabled:opacity-50"
              >
                Save
              </button>
              <button
                onClick={() => setShowCustom(false)}
                className="px-3 py-1.5 text-sm text-slate-500"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowCustom(true)}
            className="w-full flex items-center justify-center gap-2 p-3 border-2 border-dashed border-slate-300 rounded-lg text-slate-500 hover:border-blue-400 hover:text-blue-600 transition text-sm"
          >
            <Plus className="w-4 h-4" />
            Add custom secret
          </button>
        )}
      </div>
    </div>
  );
}
