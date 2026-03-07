import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { sitesApi } from "../api/sites";
import { Globe, Plus, ArrowRight } from "lucide-react";

export function SiteSelector() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");

  const { data: sitesRes, isLoading } = useQuery({
    queryKey: ["sites"],
    queryFn: sitesApi.list,
  });

  const createSite = useMutation({
    mutationFn: () => sitesApi.create({ name, domain }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["sites"] });
      navigate(`/site/${res.data.id}/dashboard`);
    },
  });

  const sites = sitesRes?.data || [];

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8">
      <div className="w-full max-w-xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-slate-900">SEM Agency</h1>
          <p className="text-slate-500 mt-2">
            Autonomous AI-powered search engine marketing
          </p>
        </div>

        {isLoading ? (
          <div className="text-center text-slate-400">Loading...</div>
        ) : (
          <>
            {/* Existing sites */}
            {sites.length > 0 && (
              <div className="space-y-3 mb-6">
                {sites.map((site) => (
                  <button
                    key={site.id}
                    onClick={() => navigate(`/site/${site.id}/dashboard`)}
                    className="w-full flex items-center justify-between p-4 bg-white rounded-lg border border-slate-200 hover:border-blue-300 hover:shadow-sm transition group"
                  >
                    <div className="flex items-center gap-3">
                      <Globe className="w-5 h-5 text-blue-500" />
                      <div className="text-left">
                        <div className="font-medium text-slate-900">
                          {site.name}
                        </div>
                        <div className="text-sm text-slate-500">
                          {site.domain}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${
                          site.status === "active"
                            ? "bg-green-100 text-green-700"
                            : site.status === "setup"
                            ? "bg-yellow-100 text-yellow-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {site.status}
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-500 transition" />
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Add site form */}
            {showForm ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createSite.mutate();
                }}
                className="bg-white rounded-lg border border-slate-200 p-6 space-y-4"
              >
                <h2 className="font-semibold text-lg">Add a new site</h2>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Site name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="My Company"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Domain
                  </label>
                  <input
                    type="text"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    placeholder="example.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={createSite.isPending}
                    className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    {createSite.isPending ? "Creating..." : "Create site"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="px-4 py-2 text-sm text-slate-600 hover:text-slate-900"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button
                onClick={() => setShowForm(true)}
                className="w-full flex items-center justify-center gap-2 p-4 border-2 border-dashed border-slate-300 rounded-lg text-slate-500 hover:border-blue-400 hover:text-blue-600 transition"
              >
                <Plus className="w-5 h-5" />
                Add a site
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
