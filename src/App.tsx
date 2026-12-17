import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ApiError } from './lib/api'
import { ConnectionsProvider } from './lib/conn'
import { Toaster } from './lib/toast'
import { AccountPage } from './pages/Account'
import { ExplorerPage } from './pages/Explorer'
import { ConnectPage, InstanceIndex, InstancesPage } from './pages/Instances'
import { IssueDetailPage } from './pages/IssueDetail'
import { IssuesPage } from './pages/Issues'
import { LogsPage } from './pages/Logs'
import { MembersPage } from './pages/Members'
import { OrgSettingsPage } from './pages/OrgSettings'
import { OverviewPage } from './pages/Overview'
import { PerformancePage, TransactionDetailPage } from './pages/Performance'
import { ProjectDetailPage } from './pages/ProjectDetail'
import { ProjectsPage } from './pages/Projects'
import { ReleaseDetailPage, ReleasesPage } from './pages/Releases'
import { TeamDetailPage, TeamsPage } from './pages/Teams'
import { MonitorDetailPage, UptimePage } from './pages/Uptime'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      retry: (n, e) => !(e instanceof ApiError && e.status >= 400 && e.status < 500) && n < 2,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ConnectionsProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<InstancesPage />} />
            <Route path="/connect" element={<ConnectPage />} />
            <Route path="/connect/:id" element={<ConnectPage />} />
            <Route path="/:inst" element={<InstanceIndex />} />
            <Route path="/:inst/:org" element={<Layout />}>
              <Route index element={<OverviewPage />} />
              <Route path="issues" element={<IssuesPage />} />
              <Route path="issues/:issueId" element={<IssueDetailPage />} />
              <Route path="issues/:issueId/events/:eventId" element={<IssueDetailPage />} />
              <Route path="performance" element={<PerformancePage />} />
              <Route path="performance/:txId" element={<TransactionDetailPage />} />
              <Route path="logs" element={<LogsPage />} />
              <Route path="uptime" element={<UptimePage />} />
              <Route path="uptime/:monitorId" element={<MonitorDetailPage />} />
              <Route path="releases" element={<ReleasesPage />} />
              <Route path="releases/:version" element={<ReleaseDetailPage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="projects/:slug" element={<ProjectDetailPage />} />
              <Route path="teams" element={<TeamsPage />} />
              <Route path="teams/:teamSlug" element={<TeamDetailPage />} />
              <Route path="members" element={<MembersPage />} />
              <Route path="settings" element={<OrgSettingsPage />} />
              <Route path="account" element={<AccountPage />} />
              <Route path="explorer" element={<ExplorerPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
        <Toaster />
      </ConnectionsProvider>
    </QueryClientProvider>
  )
}
