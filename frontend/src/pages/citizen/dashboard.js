import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { complaintsAPI } from '../../utils/api'
import useAuthStore from '../../context/authStore'
import CitizenLayout from '../../components/shared/CitizenLayout'
import { StatCard, SectionCard, Badge, PriorityBadge, PageLoader } from '../../components/ui'
import { formatDistanceToNow } from 'date-fns'

const ISSUE_EMOJI = {
  full_dustbin: '🗑️', illegal_dumping: '⚠️', burning_waste: '🔥',
  missed_collection: '🚛', overflowing_bin: '💧', other: '📍',
}

export default function CitizenDashboard() {
  const { user } = useAuthStore()

  const { data: complaintsData, isLoading } = useQuery({
    queryKey: ['my-complaints'],
    queryFn:  () => complaintsAPI.list({ limit: 8 }),
    select:   d => d.data,
  })

  const complaints = complaintsData?.data || []
  const resolved   = complaints.filter(c => c.status === 'resolved').length

  return (
    <div className="space-y-6">
      {/* Welcome banner */}
      <div className="bg-gradient-to-r from-green-600 to-green-700 rounded-2xl p-6 text-white">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Hello, {user?.name?.split(' ')[0]} 👋</h1>
            <p className="text-green-100 text-sm mt-1">{user?.wardName || 'Your Ward'} · {user?.city || 'India'}</p>
          </div>
          <Link href="/citizen/report">
            <button className="btn bg-white text-green-700 hover:bg-green-50 font-semibold shadow-sm">
              + Report Waste Issue
            </button>
          </Link>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard label="Reports Filed" value={complaintsData?.meta?.total || 0} icon="📸" color="green" />
        <StatCard label="Resolved" value={resolved} icon="✅" color="blue" />
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent complaints - takes 2 cols */}
        <div className="xl:col-span-2">
          <SectionCard
            title="My Recent Reports"
            subtitle="Track the status of your submitted complaints"
            action={
              <Link href="/citizen/complaints">
                <button className="btn-secondary btn-sm">View All</button>
              </Link>
            }
          >
            {isLoading ? (
              <PageLoader />
            ) : complaints.length === 0 ? (
              <div className="p-10 text-center text-slate-400">
                <div className="text-4xl mb-3">📭</div>
                <p className="font-medium text-slate-600">No reports yet</p>
                <p className="text-sm mt-1">Start by reporting a waste issue in your area</p>
                <Link href="/citizen/report">
                  <button className="btn-primary mt-4">Report Now</button>
                </Link>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Issue</th>
                      <th>Location</th>
                      <th>Priority</th>
                      <th>AI Detected</th>
                      <th>Status</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {complaints.map(c => (
                      <tr key={c._id}
                        className="cursor-pointer"
                        onClick={() => window.location.href = `/citizen/complaints/${c._id}`}
                      >
                        <td>
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{ISSUE_EMOJI[c.issueType] || '📍'}</span>
                            <span className="font-medium capitalize">{c.issueType.replace(/_/g, ' ')}</span>
                          </div>
                        </td>
                        <td>
                          <span className="text-slate-500 text-xs max-w-[180px] truncate block">
                            {c.address || 'Location captured'}
                          </span>
                        </td>
                        <td><PriorityBadge priority={c.priority} /></td>
                        <td>
                          {c.aiResult?.wasteType
                            ? <span className="text-green-700 font-medium capitalize text-xs">{c.aiResult.wasteType}</span>
                            : <span className="text-slate-300 text-xs">—</span>}
                        </td>
                        <td><Badge status={c.status} /></td>
                        <td className="text-slate-400 text-xs whitespace-nowrap">
                          {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard title="Quick Actions">
            <div className="p-4 space-y-3">
              <Link href="/citizen/report">
                <button className="btn-primary w-full">Report Waste</button>
              </Link>
              <Link href="/citizen/complaints">
                <button className="btn-secondary w-full">View My Reports</button>
              </Link>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}

CitizenDashboard.getLayout = page => <CitizenLayout>{page}</CitizenLayout>
