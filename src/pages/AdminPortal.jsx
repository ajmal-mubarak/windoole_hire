import {
  AlertCircle,
  Briefcase,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

const STATUS_META = {
  new: {
    label: 'New',
    badgeClass: 'bg-[#eef6ff] text-[#086cd4]',
    dotClass: 'bg-[#086cd4]',
  },
  reviewed: {
    label: 'Reviewed',
    badgeClass: 'bg-[#fef3c7] text-[#b45309]',
    dotClass: 'bg-[#d97706]',
  },
  shortlisted: {
    label: 'Shortlisted',
    badgeClass: 'bg-[#e8f8f0] text-[#15803d]',
    dotClass: 'bg-[#16a34a]',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-[#fdecec] text-[#dc2626]',
    dotClass: 'bg-[#ef4444]',
  },
}

function getInitials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')
}

function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatBytes(bytes) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function AdminPortal() {
  const [authChecking, setAuthChecking] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [adminUser, setAdminUser] = useState('')
  const [loginUsername, setLoginUsername] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)

  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [workingFilter, setWorkingFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const [selectedApp, setSelectedApp] = useState(null)
  const [notesDraft, setNotesDraft] = useState('')
  const [savingId, setSavingId] = useState('')
  const [deletingId, setDeletingId] = useState('')

  const handleUnauthorized = useCallback(() => {
    setIsAuthenticated(false)
    setAdminUser('')
    setApplications([])
    setSelectedApp(null)
    setError('')
  }, [])

  const loadApplications = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/applications', {
        credentials: 'same-origin',
      })
      if (res.status === 401) {
        handleUnauthorized()
        return
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load applications.')
      }
      setApplications(data.applications || [])
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to connect to the applications database.')
    } finally {
      setLoading(false)
    }
  }, [handleUnauthorized])

  const handleRefresh = useCallback(async () => {
    setError('')
    await loadApplications()
  }, [loadApplications])

  useEffect(() => {
    let cancelled = false
    fetch('/api/admin/session', { credentials: 'same-origin' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        return data
      })
      .then(async (session) => {
        if (cancelled) return
        if (session?.authenticated) {
          setIsAuthenticated(true)
          setAdminUser(session.username || '')
          setLoading(true)
          const res = await fetch('/api/applications', {
            credentials: 'same-origin',
          })
          if (cancelled) return
          if (res.status === 401) {
            handleUnauthorized()
            return
          }
          const data = await res.json().catch(() => ({}))
          if (!res.ok) {
            throw new Error(data.error || 'Failed to load applications.')
          }
          setApplications(data.applications || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Unable to verify session.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
          setAuthChecking(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [handleUnauthorized])

  async function handleLogin(e) {
    e.preventDefault()
    setLoginError('')
    if (!loginUsername.trim() || !loginPassword) {
      setLoginError('Please enter both username and password.')
      return
    }
    setLoggingIn(true)
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Login failed.')
      }
      setIsAuthenticated(true)
      setAdminUser(data.username || loginUsername.trim())
      setLoginPassword('')
      await loadApplications()
    } catch (err) {
      setLoginError(err.message || 'Invalid credentials.')
    } finally {
      setLoggingIn(false)
    }
  }

  async function handleLogout() {
    await fetch('/api/admin/logout', {
      method: 'POST',
      credentials: 'same-origin',
    }).catch(() => {})
    handleUnauthorized()
    setLoginPassword('')
    setLoginError('')
  }

  function openApplicationModal(app) {
    setSelectedApp(app)
    setNotesDraft(app.admin_notes || '')
  }

  const filteredApplications = useMemo(() => {
    const q = search.trim().toLowerCase()
    return applications.filter((app) => {
      if (workingFilter === 'yes' && !app.currently_working) return false
      if (workingFilter === 'no' && app.currently_working) return false
      if (statusFilter !== 'all' && app.status !== statusFilter) return false
      if (!q) return true

      return (
        app.name.toLowerCase().includes(q) ||
        app.email.toLowerCase().includes(q) ||
        app.phone.toLowerCase().includes(q) ||
        (app.current_education || '').toLowerCase().includes(q)
      )
    })
  }, [applications, search, workingFilter, statusFilter])

  const stats = useMemo(() => {
    const total = applications.length
    const working = applications.filter((a) => a.currently_working).length
    const studying = applications.filter((a) => !a.currently_working).length
    const shortlisted = applications.filter((a) => a.status === 'shortlisted').length
    return { total, working, studying, shortlisted }
  }, [applications])

  async function updateApplication(id, payload) {
    setSavingId(id)
    try {
      const res = await fetch(`/api/applications/${id}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (res.status === 401) {
        handleUnauthorized()
        return
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update application.')
      }
      setApplications((prev) =>
        prev.map((item) => (item.id === id ? data.application : item)),
      )
      if (selectedApp?.id === id) {
        setSelectedApp(data.application)
      }
    } catch (err) {
      alert(err.message)
    } finally {
      setSavingId('')
    }
  }

  async function deleteApplication(id) {
    if (!window.confirm('Are you sure you want to delete this application?')) {
      return
    }
    setDeletingId(id)
    try {
      const res = await fetch(`/api/applications/${id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      if (res.status === 401) {
        handleUnauthorized()
        return
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to delete application.')
      }
      setApplications((prev) => prev.filter((item) => item.id !== id))
      if (selectedApp?.id === id) {
        setSelectedApp(null)
      }
    } catch (err) {
      alert(err.message)
    } finally {
      setDeletingId('')
    }
  }

  if (authChecking) {
    return (
      <main className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-24 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#086cd4]" />
        <p className="mt-3 text-sm font-medium text-[#5c6f84]">
          Checking admin session...
        </p>
      </main>
    )
  }

  if (!isAuthenticated) {
    return (
      <main className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-[24px] border border-[#e3ebf4] bg-white p-7 shadow-[0_14px_40px_rgba(7,34,68,0.07)] sm:p-9">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#e3ebf4] bg-[#f8fbff]">
              <ShieldCheck className="h-7 w-7 text-[#086cd4]" />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[#072244]">
              Admin Sign In
            </h1>
            <p className="mt-1.5 text-xs text-[#5c6f84]">
              Enter your <span className="font-semibold text-[#072244]">windoole</span>{' '}
              admin credentials to view candidate applications.
            </p>
          </div>

          {loginError && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-[#fecaca] bg-[#fef2f2] p-3.5 text-xs font-medium text-[#b91c1c]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="mb-1.5 block text-xs font-semibold text-[#072244]"
              >
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7a8ea3]" />
                <input
                  id="admin-username"
                  type="text"
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="Enter admin username"
                  className="w-full rounded-xl border border-[#dce6f2] bg-[#f9fbfd] py-3 pr-4 pl-10 text-sm text-[#072244] placeholder-[#94a3b8] transition-all focus:border-[#086cd4] focus:bg-white focus:ring-3 focus:ring-[#086cd4]/15 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-xs font-semibold text-[#072244]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7a8ea3]" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full rounded-xl border border-[#dce6f2] bg-[#f9fbfd] py-3 pr-11 pl-10 text-sm text-[#072244] placeholder-[#94a3b8] transition-all focus:border-[#086cd4] focus:bg-white focus:ring-3 focus:ring-[#086cd4]/15 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-[#64748b] hover:text-[#072244]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#086cd4] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#0659b2] disabled:cursor-not-allowed disabled:opacity-65"
            >
              {loggingIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  <span>Sign In to Admin Portal</span>
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Page Header */}
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#eef6ff] px-3 py-1 text-xs font-bold text-[#086cd4]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#086cd4]" />
            windoole Admin{adminUser ? ` · ${adminUser}` : ''}
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#072244] sm:text-3xl">
            Candidate Applications
          </h1>
          <p className="mt-1 text-sm text-[#5c6f84]">
            Review applicants, inspect CVs, and manage hiring status in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#dce6f2] bg-white px-4 py-2.5 text-sm font-semibold text-[#072244] shadow-xs transition-all hover:border-[#086cd4] hover:text-[#086cd4]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-[#072244] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#0d315e]"
          >
            <span>Open Hiring Page</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl border border-[#fecaca] bg-white px-4 py-2.5 text-sm font-semibold text-[#dc2626] shadow-xs transition-all hover:bg-[#fef2f2]"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="mb-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e3ebf4] bg-white p-5 shadow-[0_6px_20px_rgba(7,34,68,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-[#5c6f84] uppercase">
              Total Applicants
            </span>
            <Users className="h-4 w-4 text-[#086cd4]" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#072244]">
            {stats.total}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e3ebf4] bg-white p-5 shadow-[0_6px_20px_rgba(7,34,68,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-[#5c6f84] uppercase">
              Currently Working
            </span>
            <Briefcase className="h-4 w-4 text-[#086cd4]" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#072244]">
            {stats.working}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e3ebf4] bg-white p-5 shadow-[0_6px_20px_rgba(7,34,68,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-[#5c6f84] uppercase">
              In Education
            </span>
            <GraduationCap className="h-4 w-4 text-[#086cd4]" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#072244]">
            {stats.studying}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e3ebf4] bg-white p-5 shadow-[0_6px_20px_rgba(7,34,68,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-[#5c6f84] uppercase">
              Shortlisted
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#16a34a]" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#072244]">
            {stats.shortlisted}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#e3ebf4] bg-white p-4 shadow-[0_6px_20px_rgba(7,34,68,0.04)] md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7a8ea3]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, phone, or education..."
            className="w-full rounded-xl border border-[#dce6f2] bg-[#f9fbfd] py-2.5 pr-4 pl-10 text-sm text-[#072244] placeholder-[#94a3b8] focus:border-[#086cd4] focus:bg-white focus:ring-3 focus:ring-[#086cd4]/15 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#dce6f2] bg-[#f9fbfd] p-1">
            {[
              { id: 'all', label: 'All' },
              { id: 'yes', label: 'Working' },
              { id: 'no', label: 'Not Working' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setWorkingFilter(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  workingFilter === opt.id
                    ? 'bg-[#086cd4] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#072244]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-xl border border-[#dce6f2] bg-[#f9fbfd] px-3 py-2 text-xs font-semibold text-[#072244] focus:border-[#086cd4] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="new">New</option>
            <option value="reviewed">Reviewed</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Content State */}
      {error && (
        <div className="mb-6 rounded-2xl border border-[#fecaca] bg-[#fef2f2] p-5 text-sm text-[#b91c1c]">
          <p className="font-semibold">Database Error</p>
          <p className="mt-1">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#e3ebf4] bg-white py-16 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#086cd4]" />
          <p className="mt-3 text-sm font-medium text-[#5c6f84]">
            Loading applications from PostgreSQL...
          </p>
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="rounded-2xl border border-[#e3ebf4] bg-white px-6 py-14 text-center shadow-[0_6px_20px_rgba(7,34,68,0.04)]">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef6ff] text-[#086cd4]">
            <Users className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#072244]">
            {applications.length === 0
              ? 'No applications submitted yet'
              : 'No matching applications'}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#5c6f84]">
            {applications.length === 0
              ? 'Submitted applications will appear here automatically.'
              : 'Try adjusting your search or filter selections.'}
          </p>
          {applications.length === 0 && (
            <Link
              to="/"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#086cd4] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0659b2]"
            >
              Go to Hiring Page
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredApplications.map((app) => {
            const statusInfo = STATUS_META[app.status] || STATUS_META.new
            return (
              <article
                key={app.id}
                className="flex flex-col justify-between rounded-[20px] border border-[#e3ebf4] bg-white p-5 shadow-[0_6px_24px_rgba(7,34,68,0.04)] transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(7,34,68,0.08)]"
              >
                <div>
                  {/* Card Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${statusInfo.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotClass}`} />
                      {statusInfo.label}
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs text-[#64748b]">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(app.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  {/* Avatar + Name */}
                  <div className="mt-4 flex items-center gap-3.5">
                    {app.has_photo ? (
                      <img
                        src={`/api/applications/${app.id}/photo`}
                        alt={app.name}
                        className="h-12 w-12 shrink-0 rounded-full border border-[#dce6f2] object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#eef6ff] font-display text-sm font-bold text-[#086cd4]">
                        {getInitials(app.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-lg font-bold text-[#072244]">
                        {app.name}
                      </h2>
                      <p className="truncate text-xs text-[#5c6f84]">{app.email}</p>
                    </div>
                  </div>

                  {/* Contact & Working/Education info */}
                  <div className="mt-4 space-y-2 rounded-xl bg-[#f8fbff] p-3 text-xs">
                    <div className="flex items-center gap-2 text-[#334155]">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-[#086cd4]" />
                      <span className="truncate font-medium">{app.phone}</span>
                    </div>

                    <div className="flex items-center gap-2 text-[#334155]">
                      <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#086cd4]" />
                      <span>
                        Currently Working:{' '}
                        <strong className="text-[#072244]">
                          {app.currently_working ? 'Yes' : 'No'}
                        </strong>
                      </span>
                    </div>

                    {!app.currently_working && app.current_education && (
                      <div className="flex items-start gap-2 text-[#334155]">
                        <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#086cd4]" />
                        <span className="line-clamp-2 font-medium text-[#072244]">
                          {app.current_education}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Actions */}
                <div className="mt-5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openApplicationModal(app)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#086cd4] px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0659b2]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>View Application</span>
                  </button>

                  <a
                    href={`/api/applications/${app.id}/cv?download=1`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#072244] px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0d315e]"
                    title={`Download ${app.cv_filename}`}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>CV</span>
                  </a>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selectedApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#072244]/45 p-4 backdrop-blur-xs"
          onClick={() => setSelectedApp(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[24px] border border-[#e3ebf4] bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#eef3f8] pb-5">
              <div className="flex items-center gap-4">
                {selectedApp.has_photo ? (
                  <img
                    src={`/api/applications/${selectedApp.id}/photo`}
                    alt={selectedApp.name}
                    className="h-16 w-16 rounded-full border-2 border-[#086cd4] object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#eef6ff] font-display text-lg font-bold text-[#086cd4]">
                    {getInitials(selectedApp.name)}
                  </div>
                )}

                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#072244] sm:text-2xl">
                    {selectedApp.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5c6f84]">
                    Applied {formatDate(selectedApp.created_at)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="rounded-xl p-2 text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-[#072244]"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Metadata Grid */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <a
                href={`mailto:${selectedApp.email}`}
                className="flex items-center gap-3 rounded-xl border border-[#e3ebf4] bg-[#f9fbfd] p-3.5 text-sm transition-colors hover:border-[#086cd4]"
              >
                <Mail className="h-4 w-4 shrink-0 text-[#086cd4]" />
                <div className="min-w-0">
                  <p className="text-xs text-[#64748b]">Email</p>
                  <p className="truncate font-semibold text-[#072244]">
                    {selectedApp.email}
                  </p>
                </div>
              </a>

              <a
                href={`tel:${selectedApp.phone}`}
                className="flex items-center gap-3 rounded-xl border border-[#e3ebf4] bg-[#f9fbfd] p-3.5 text-sm transition-colors hover:border-[#086cd4]"
              >
                <Phone className="h-4 w-4 shrink-0 text-[#086cd4]" />
                <div className="min-w-0">
                  <p className="text-xs text-[#64748b]">Phone</p>
                  <p className="truncate font-semibold text-[#072244]">
                    {selectedApp.phone}
                  </p>
                </div>
              </a>

              <div className="flex items-center gap-3 rounded-xl border border-[#e3ebf4] bg-[#f9fbfd] p-3.5 text-sm">
                <Briefcase className="h-4 w-4 shrink-0 text-[#086cd4]" />
                <div>
                  <p className="text-xs text-[#64748b]">Currently Working</p>
                  <p className="font-semibold text-[#072244]">
                    {selectedApp.currently_working ? 'Yes' : 'No'}
                  </p>
                </div>
              </div>

              {!selectedApp.currently_working && (
                <div className="flex items-center gap-3 rounded-xl border border-[#e3ebf4] bg-[#f9fbfd] p-3.5 text-sm">
                  <GraduationCap className="h-4 w-4 shrink-0 text-[#086cd4]" />
                  <div className="min-w-0">
                    <p className="text-xs text-[#64748b]">Current Education</p>
                    <p className="font-semibold text-[#072244]">
                      {selectedApp.current_education || 'Not specified'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* CV Section & Inline PDF Preview */}
            <div className="mt-6">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#072244]">
                  <FileText className="h-4 w-4 text-[#086cd4]" />
                  <span>{selectedApp.cv_filename}</span>
                  <span className="text-xs font-normal text-[#64748b]">
                    ({formatBytes(selectedApp.cv_size)})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`/api/applications/${selectedApp.id}/cv`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce6f2] bg-white px-3 py-1.5 text-xs font-semibold text-[#072244] hover:border-[#086cd4] hover:text-[#086cd4]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Tab</span>
                  </a>
                  <a
                    href={`/api/applications/${selectedApp.id}/cv?download=1`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#086cd4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0659b2]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download CV</span>
                  </a>
                </div>
              </div>

              {selectedApp.cv_mime_type === 'application/pdf' ||
              selectedApp.cv_filename.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  title={`${selectedApp.name} CV`}
                  src={`/api/applications/${selectedApp.id}/cv`}
                  className="h-80 w-full rounded-xl border border-[#dce6f2] bg-[#f8fafc]"
                />
              ) : (
                <div className="rounded-xl border border-[#e3ebf4] bg-[#f8fbff] p-4 text-xs text-[#5c6f84]">
                  Inline preview is available for PDF files. Click{' '}
                  <strong>Download CV</strong> above to open{' '}
                  <span className="font-semibold text-[#072244]">
                    {selectedApp.cv_filename}
                  </span>
                  .
                </div>
              )}
            </div>

            {/* Status & Admin Notes */}
            <div className="mt-6 rounded-2xl border border-[#e3ebf4] bg-[#f8fbff] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm font-bold text-[#072244]">Review Status</span>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(STATUS_META).map(([key, meta]) => (
                    <button
                      key={key}
                      type="button"
                      disabled={savingId === selectedApp.id}
                      onClick={() => updateApplication(selectedApp.id, { status: key })}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                        selectedApp.status === key
                          ? 'bg-[#086cd4] text-white shadow-xs'
                          : 'border border-[#dce6f2] bg-white text-[#475569] hover:border-[#086cd4]'
                      }`}
                    >
                      {meta.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <label
                  htmlFor="adminNotes"
                  className="mb-1.5 block text-xs font-semibold text-[#475569]"
                >
                  Admin Notes
                </label>
                <textarea
                  id="adminNotes"
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Add interview feedback or internal review notes..."
                  className="w-full rounded-xl border border-[#dce6f2] bg-white p-3 text-sm text-[#072244] placeholder-[#94a3b8] focus:border-[#086cd4] focus:outline-none"
                />
                <div className="mt-3 flex items-center justify-between">
                  <button
                    type="button"
                    disabled={deletingId === selectedApp.id}
                    onClick={() => deleteApplication(selectedApp.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecaca] bg-white px-3.5 py-2 text-xs font-semibold text-[#dc2626] transition-colors hover:bg-[#fef2f2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {deletingId === selectedApp.id ? 'Deleting...' : 'Delete'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={savingId === selectedApp.id}
                    onClick={() =>
                      updateApplication(selectedApp.id, { admin_notes: notesDraft })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#072244] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0d315e]"
                  >
                    {savingId === selectedApp.id ? 'Saving...' : 'Save Notes'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
