import { Routes, Route, Navigate } from "react-router-dom";
import { Layout } from "./components/Layout";
import { SiteSelector } from "./pages/SiteSelector";
import { Dashboard } from "./pages/Dashboard";
import { Pipeline } from "./pages/Pipeline";
// PipelineDetail is now inline in the Pipeline kanban sidebar
import { Agents } from "./pages/Agents";
import { AgentDetail } from "./pages/AgentDetail";
import { Issues } from "./pages/Issues";
import { LinkBuilding } from "./pages/LinkBuilding";
import { Reports } from "./pages/Reports";
import { Activity } from "./pages/Activity";
import { Settings } from "./pages/Settings";
import { Secrets } from "./pages/Secrets";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<SiteSelector />} />
      <Route path="/site/:siteId" element={<Layout />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="pipeline" element={<Pipeline />} />
        <Route path="pipeline/:itemId" element={<Navigate to="../pipeline" replace />} />
        <Route path="agents" element={<Agents />} />
        <Route path="agents/:agentId" element={<AgentDetail />} />
        <Route path="issues" element={<Issues />} />
        <Route path="links" element={<LinkBuilding />} />
        <Route path="reports" element={<Reports />} />
        <Route path="activity" element={<Activity />} />
        <Route path="settings" element={<Settings />} />
        <Route path="secrets" element={<Secrets />} />
      </Route>
    </Routes>
  );
}
