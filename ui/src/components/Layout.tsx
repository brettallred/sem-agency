import { Outlet, NavLink, useParams } from "react-router-dom";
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
} from "lucide-react";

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

export function Layout() {
  const { siteId } = useParams<{ siteId: string }>();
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
    </div>
  );
}
