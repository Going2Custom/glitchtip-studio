// Shapes observed from GlitchTip 6.x (Sentry-compatible API). Only the fields
// the UI relies on are typed; everything else stays reachable through `any`-free
// index access in the JSON viewers.

export interface Avatar {
  avatarType: string
  avatarUuid: string | null
}

export interface Organization {
  id: string
  name: string
  slug: string
  dateCreated: string
  isAcceptingEvents: boolean
  eventThrottleRate: number
  require2fa: boolean
  status: { id: string; name: string }
  projects?: Project[]
  teams?: Team[]
}

export interface Project {
  id: string
  name: string
  slug: string
  platform: string | null
  dateCreated: string
  firstEvent: string | null
  isMember: boolean
  hasAccess: boolean
  eventThrottleRate: number
  scrubIPAddresses: boolean
  teams?: { id: string; slug: string }[]
  organization?: Organization
}

export interface Team {
  id: string
  slug: string
  dateCreated: string
  isMember: boolean
  memberCount: number
  projects?: Project[]
}

export interface User {
  id: string
  username: string
  email: string
  name: string
  dateJoined: string
  lastLogin: string | null
  isSuperuser: boolean
  isActive: boolean
  hasPasswordAuth: boolean
  options: {
    timezone: string | null
    stacktraceOrder: number | null
    language: string | null
    clock24Hours: boolean | null
    preferredTheme: string | null
  }
}

export interface Member {
  id: string
  role: 'member' | 'admin' | 'manager' | 'owner'
  roleName: string
  dateCreated: string
  email: string
  user: User | null
  pending: boolean
  isOwner: boolean
  teams?: string[]
}

export interface ReleaseRef {
  version: string
  shortVersion: string
  dateCreated: string
  dateReleased: string | null
}

export type IssueStatus = 'unresolved' | 'resolved' | 'ignored'
export type Level = 'fatal' | 'error' | 'warning' | 'info' | 'debug' | 'sample' | string

export interface Issue {
  id: string
  shortId: string
  title: string
  culprit: string
  count: string
  userCount: number
  level: Level
  status: IssueStatus
  type: string
  metadata: { type?: string; value?: string; filename?: string; function?: string; title?: string }
  project: { id: string; slug: string; name: string; platform: string | null }
  numComments: number
  firstSeen: string
  lastSeen: string
  firstRelease: ReleaseRef | null
  lastRelease: ReleaseRef | null
  assignedTo: Actor | null
  permalink: string
  statusDetails: Record<string, unknown>
  userReportCount?: number
  stats?: Record<string, [number, number][] | null>
}

export interface Actor {
  type: 'user' | 'team'
  id: string
  name: string
  username?: string | null
  email?: string | null
  slug?: string | null
}

export interface IssueStats {
  id: string
  count: string
  userCount: number
  firstSeen: string
  lastSeen: string
  isUnhandled: boolean
  stats: Record<string, [number, number][] | null>
}

export interface Frame {
  filename?: string | null
  absPath?: string | null
  module?: string | null
  function?: string | null
  lineNo?: number | null
  colNo?: number | null
  inApp?: boolean
  context_line?: string | null
  context?: [number, string][]
  vars?: Record<string, unknown> | null
  package?: string | null
  platform?: string | null
  rawFunction?: string | null
}

export interface ExceptionValue {
  type?: string
  value?: string
  module?: string
  mechanism?: { type?: string; handled?: boolean }
  stacktrace?: { frames: Frame[] } | null
  rawStacktrace?: { frames: Frame[] } | null
}

export interface Breadcrumb {
  type?: string
  category?: string
  message?: string
  data?: Record<string, unknown> | null
  level?: string
  timestamp?: string
}

export interface EventEntry {
  type: 'exception' | 'breadcrumbs' | 'request' | 'message' | 'stacktrace' | 'threads' | 'csp' | string
  data: Record<string, unknown>
}

export interface GTEvent {
  id: string
  eventID: string
  groupID: string
  projectID: number
  platform: string
  dateCreated: string
  dateReceived: string
  title: string
  message: string
  culprit: string
  type: string
  metadata: Issue['metadata']
  tags: { key: string; value: string }[]
  entries: EventEntry[]
  contexts: Record<string, Record<string, unknown>>
  context: Record<string, unknown> | null
  user: Record<string, unknown> | null
  sdk: { name?: string; version?: string; integrations?: string[] } | null
  packages: Record<string, string> | null
  previousEventID?: string | null
  nextEventID?: string | null
  dist?: string | null
  errors?: unknown
  userReport?: unknown
}

/** The /events/ list endpoints answer in snake_case; normalise to the detail shape. */
export function normalizeEvent(e: Record<string, unknown>): GTEvent {
  return {
    ...(e as unknown as GTEvent),
    eventID: (e.eventID ?? e.event_id) as string,
    groupID: (e.groupID ?? e.group_id) as string,
    projectID: (e.projectID ?? e.project_id) as number,
    dateCreated: (e.dateCreated ?? e.date_created) as string,
    dateReceived: (e.dateReceived ?? e.date_received) as string,
  }
}

export interface TagSummary {
  key: string
  name: string
  uniqueValues: number
  totalValues: number
  topValues: { name: string; value: string; count: number; key: string }[]
}

export interface Comment {
  id: number
  data: { text: string }
  dateCreated: string
  user: { id: string; email: string; name?: string } | null
  type?: string
}

export interface UserReport {
  id: string
  eventID: string
  name: string
  email: string
  comments: string
  dateCreated: string
}

export interface IssueHash {
  id: string
  latestEvent: GTEvent | null
}

export interface ProjectKey {
  id: string
  name: string
  label: string
  public: string
  dateCreated: string
  rateLimit: { window: number; count: number } | null
  dsn: { public: string; secret: string; security: string }
  projectID: number
}

export interface Environment {
  id: number
  name: string
  isHidden?: boolean
}

export interface AlertRecipient {
  id?: number
  recipientType: 'email' | 'webhook' | 'discord' | 'googlechat' | string
  url: string
  config?: Record<string, unknown>
  tagsToAdd?: string[]
}

export interface ProjectAlert {
  id: number
  name: string
  timespanMinutes: number | null
  quantity: number | null
  uptime: boolean
  alertRecipients: AlertRecipient[]
}

export interface Release {
  version: string
  shortVersion: string
  ref: string | null
  url: string | null
  dateCreated: string
  dateReleased: string | null
  commitCount: number
  deployCount: number
  projects: { name: string; slug: string }[]
  repository?: unknown
  data?: Record<string, unknown>
}

export interface Deploy {
  id: number
  environment: string
  url: string
  dateCreated: string
  dateStarted: string | null
  dateFinished: string | null
  name?: string
}

export interface ReleaseFile {
  id: string
  name: string
  size: number
  sha1: string
  dateCreated: string
  headers?: Record<string, string>
  dist?: string | null
}

export interface ReleaseCommit {
  id: string
  message?: string
  authorName?: string
  authorEmail?: string
  dateCreated?: string
}

export interface TransactionGroup {
  id: number
  project: number
  transaction: string
  op: string
  method: string
  count: number
  avgDuration: number
  p50: number | null
  p95: number | null
  errorCount: number
  errorRate: number
  throughput: number
  firstSeen: string
  lastSeen: string
}

export interface SpanGroupRow {
  op?: string
  description?: string
  [k: string]: unknown
}

export interface Monitor {
  id: number
  name: string
  url: string | null
  monitorType: 'Ping' | 'GET' | 'POST' | 'SSL' | 'Heartbeat' | 'TCP Port' | string
  expectedStatus: number | null
  expectedBody: string
  interval: number
  timeout: number | null
  confirmationThreshold: number
  isUp: boolean | null
  lastChange: string | null
  heartbeatEndpoint: string | null
  projectID: number | null
  projectName: string | null
  environmentID: number | null
  envName: string | null
  created: string
  checks: MonitorCheck[]
}

export interface MonitorCheck {
  startCheck: string
  isUp: boolean
  reason: number | null
  responseTime?: number | null
  isChange?: boolean
}

export interface StatusPage {
  name: string
  slug: string
  isPublic: boolean
  monitors?: Monitor[]
}

export interface LogRecord {
  id: string
  timestamp: string
  level: string
  body: string
  service: string
  environment: string
  host: string
  traceID: string | null
  spanID: string | null
  severityNumber: number
  data: Record<string, unknown>
  projectId: number
}

export interface Series {
  intervals: string[]
  series: { name: string; data: number[] }[]
}

export interface StatsV2 {
  intervals: string[]
  groups: { by?: Record<string, unknown>; series: Record<string, (number | null)[]> }[]
}

export interface ApiRoot {
  version: string
  user: User | null
  auth: { id: number; label: string; scopes: string[]; created: string } | null
}

export interface InstanceSettings {
  version: string
  enabledFeatures: string[]
  billingEnabled: boolean
  enableUserRegistration: boolean
  enableOrganizationCreation: boolean
  glitchtipInstanceName: string | null
  serverTimeZone: string
}

export interface Repository {
  id: string
  name: string
  url: string
  provider?: unknown
  dateCreated?: string
}

export interface SocialApp {
  id: number
  name: string
  provider: string
  clientID: string
  serverUrl?: string | null
}

export interface ApiToken {
  id: number
  label: string
  scopes: string[]
  created: string
  token?: string
}
