import { useState } from "react";
import { Outlet, NavLink, useParams, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { sitesApi } from "../api/sites";
import {
  LayoutDashboard,
  FileText,
  Bot,
  AlertTriangle,
  Link2,
  BarChart3,
  Activity,
  Settings,
  Globe,
  KeyRound,
  MessageSquare,
} from "lucide-react";
import { ChatPanel } from "./ChatPanel";

const navItems = [
  { to: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "pipeline", label: "Content Pipeline", icon: FileText },
  { to: "agents", label: "Agents", icon: Bot },
  { to: "issues", label: "Technical SEO", icon: AlertTriangle },
  { to: "links", label: "Link Building", icon: Link2 },
  { to: "reports", label: "Reports", icon: BarChart3 },
  { to: "activity", label: "Activity", icon: Activity },
  { to: "settings", label: "Settings", icon: Settings },
  { to: "secrets", label: "API Keys", icon: KeyRound },
];

function usePageContext(): string {
  const location = useLocation();
  const path = location.pathname;

  // Extract the page segment after /site/:siteId/
  const match = path.match(/\/site\/[^/]+\/(.+)/);
  const page = match?.[1] || "dashboard";

  if (page === "dashboard") return "User is viewing the Dashboard with site overview stats";
  if (page.startsWith("pipeline/")) {
    const itemId = page.split("/")[1];
    return `User is viewing pipeline item detail (id: ${itemId})`;
  }
  if (page === "pipeline") return "User is viewing the Content Pipeline kanban board";
  if (page.startsWith("agents/")) {
    const agentId = page.split("/")[1];
    return `User is viewing agent detail (id: ${agentId})`;
  }
  if (page === "agents") return "User is viewing the Agents overview page";
  if (page === "issues") return "User is viewing Technical SEO issues";
  if (page === "links") return "User is viewing Link Building prospects and outreach";
  if (page === "reports") return "User is viewing Reports";
  if (page === "activity") return "User is viewing the Activity audit log";
  if (page === "settings") return "User is viewing Site Settings";
  if (page === "secrets") return "User is viewing API Keys configuration";

  return `User is on page: ${page}`;
}

export function Layout() {
  const { siteId } = useParams<{ siteId: string }>();
  const [chatOpen, setChatOpen] = useState(false);
  const pageContext = usePageContext();

  const { data: siteRes } = useQuery({
    queryKey: ["site", siteId],
    queryFn: () => sitesApi.get(siteId!),
    enabled: !!siteId,
  });

  const site = siteRes?.data;

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col">
        <NavLink
          to="/"
          className="px-6 py-5 border-b border-slate-700 hover:bg-slate-800 transition"
        >
          <div className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
            SEM Agency
          </div>
          {site && (
            <div className="mt-1 flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-400" />
              <span className="text-sm font-medium truncate">{site.domain}</span>
            </div>
          )}
        </NavLink>

        <nav className="flex-1 py-4">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={`/site/${siteId}/${to}`}
              className={({ isActive }) =>
                `flex items-center gap-3 px-6 py-2.5 text-sm transition ${
                  isActive
                    ? "bg-slate-800 text-white border-r-2 border-blue-500"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/50"
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="px-6 py-4 border-t border-slate-700">
          <div className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full ${
                site?.status === "active" ? "bg-green-400" : "bg-yellow-400"
              }`}
            />
            <span className="text-xs text-slate-400 capitalize">
              {site?.status || "loading"}
            </span>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <div className="p-8">
          <Outlet />
        </div>
      </main>

      {/* Floating chat button */}
      <button
        onClick={() => setChatOpen(true)}
        className={`fixed bottom-6 right-6 w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 hover:scale-105 active:scale-95 transition-all z-30 flex items-center justify-center ${
          chatOpen ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        <MessageSquare className="w-5 h-5" />
      </button>

      {/* Chat panel */}
      {siteId && (
        <ChatPanel
          siteId={siteId}
          pageContext={pageContext}
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
        />
      )}
    </div>
  );
}
