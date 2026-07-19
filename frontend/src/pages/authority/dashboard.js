import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { complaintsAPI } from '../../utils/api'
import useAuthStore from '../../context/authStore'
import AuthorityLayout from '../../components/authority/AuthorityLayout'
import { StatCard, SectionCard, Badge, PriorityBadge, PageLoader, EmptyState } from '../../components/ui'
import { formatDistanceToNow } from 'date-fns'

const ISSUE_EMOJI = {
  full_dustbin: '🗑️', illegal_dumping: '⚠️', burning_waste: '🔥',
  missed_collection: '🚛', overflowing_bin: '💧', other: '📍',
}

export default function AuthorityDashboard() {
  const { user } = useAuthStore()

  // Fetch all complaints in the authority's ward
  const { data: complaintsData, isLoading } = useQuery({
    queryKey: ['authority-complaints'],
    queryFn:  () => complaintsAPI.list({ limit: 100 }), // Load a larger list to compute stats locally
    select:   d => d.data,
  })

  if (isLoading) return <AuthorityLayout><PageLoader /></AuthorityLayout>

  const complaints = complaintsData?.data || []
  const total = complaintsData?.meta?.total || complaints.length
  
  const pending = complaints.filter(c => c.status === 'pending').length
  const active = complaints.filter(c => ['assigned', 'in_progress'].includes(c.status)).length
  const resolved = complaints.filter(c => c.status === 'resolved').length
  const rejected = complaints.filter(c => c.status === 'rejected').length

  const recentComplaints = complaints.slice(0, 5)

  return (
    <AuthorityLayout>
      <div className="space-y-6">
        {/* Welcome banner */}
        <div className="bg-gradient-to-r from-indigo-700 to-indigo-900 rounded-2xl p-6 text-white shadow-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">Welcome back, {user?.name?.split(' ')[0]} 👋</h1>
              <p className="text-indigo-100 text-sm mt-1">
                Managing {user?.wardName || 'assigned ward'} · {user?.city || 'India'}
              </p>
            </div>
            <Link href="/authority/complaints">
              <button className="btn bg-white text-indigo-700 hover:bg-indigo-50 font-semibold shadow-sm">
                📋 Manage Reports
              </button>
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Reports" value={total} icon="📋" color="slate" />
          <StatCard label="Pending" value={pending} icon="⏳" color="amber" />
          <StatCard label="Active Tasks" value={active} icon="🔄" color="blue" />
          <StatCard label="Resolved" value={resolved} icon="✅" color="green" />
        </div>

        {/* Recent reports section */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2">
            <SectionCard
              title="Recent Ward Reports"
              subtitle="Latest reports submitted by citizens in your ward"
              action={
                <Link href="/authority/complaints">
                  <button className="btn-secondary btn-sm">View All</button>
                </Link>
              }
            >
              {recentComplaints.length === 0 ? (
                <EmptyState title="No complaints filed yet" subtitle="Complaints from citizens will appear here." icon="🎉" />
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentComplaints.map(c => (
                    <div key={c._id} className="p-4 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-3xl flex-shrink-0">{ISSUE_EMOJI[c.issueType] || '📍'}</span>
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-slate-800 capitalize truncate">
                            {c.issueType?.replace(/_/g, ' ')}
                          </h4>
                          <p className="text-xs text-slate-400 mt-0.5 truncate">
                            {c.address || 'GPS coordinates only'}
                          </p>
                          <p className="text-xxs text-slate-400 mt-1">
                            Filed {formatDistanceToNow(new Date(c.createdAt))} ago by {c.userId?.name || 'Citizen'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 flex-shrink-0">
                        <PriorityBadge priority={c.priority} />
                        <Badge status={c.status} />
                        <Link href={`/authority/complaints/${c._id}`}>
                          <button className="btn-secondary btn-sm px-3">Manage</button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>

          {/* Quick Actions Panel */}
          <div className="space-y-6">
            <SectionCard title="Quick Actions">
              <div className="p-5 space-y-3">
                <Link href="/authority/workforce" className="block">
                  <div className="flex items-center gap-3 p-3 bg-blue-50 hover:bg-blue-100 rounded-xl border border-blue-100 transition-colors cursor-pointer text-blue-700">
                    <span className="text-2xl">👷</span>
                    <div>
                      <h4 className="text-sm font-bold">Workforce Management</h4>
                      <p className="text-xs text-blue-600">Track and assign workers</p>
                    </div>
                  </div>
                </Link>

                <Link href="/authority/analytics" className="block">
                  <div className="flex items-center gap-3 p-3 bg-purple-50 hover:bg-purple-100 rounded-xl border border-purple-100 transition-colors cursor-pointer text-purple-700">
                    <span className="text-2xl">📈</span>
                    <div>
                      <h4 className="text-sm font-bold">Trends & Forecasting</h4>
                      <p className="text-xs text-purple-600">Forecast future waste metrics</p>
                    </div>
                  </div>
                </Link>
              </div>
            </SectionCard>
          </div>
        </div>
      </div>
    </AuthorityLayout>
  )
}
