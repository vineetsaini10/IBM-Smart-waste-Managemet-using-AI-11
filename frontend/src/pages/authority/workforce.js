import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { workersAPI } from '../../utils/api'
import AuthorityLayout from '../../components/authority/AuthorityLayout'
import { StatCard, SectionCard, PageLoader, EmptyState } from '../../components/ui'

function WorkerStatusBadge({ status }) {
  const map = {
    available: <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-green-50 text-green-700 border border-green-200">🟢 Available</span>,
    busy:      <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-blue-50 text-blue-700 border border-blue-200">🔵 Busy</span>,
    break:     <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200">🟡 On Break</span>,
    offline:   <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-600 border border-slate-200">⚪ Offline</span>,
  }
  return map[status] || <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-50 text-slate-500">{status}</span>
}

export default function AuthorityWorkforcePage() {
  const [filterStatus, setFilterStatus] = useState('all')

  const { data, isLoading } = useQuery({
    queryKey: ['authority-workers', filterStatus],
    queryFn: () => workersAPI.list({
      status: filterStatus === 'all' ? undefined : filterStatus,
    }),
    select: d => d.data,
  })

  if (isLoading) return <AuthorityLayout><PageLoader /></AuthorityLayout>

  const workers = data?.workers || []
  
  // Calculate stats locally
  const total = workers.length
  const available = workers.filter(w => w.status === 'available').length
  const busy = workers.filter(w => w.status === 'busy').length
  const offline = workers.filter(w => ['break', 'offline'].includes(w.status)).length

  return (
    <AuthorityLayout>
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">Workforce Management</h1>
            <p className="page-sub">Monitor and coordinate waste collection workers in your ward</p>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Workforce" value={total} icon="👷" color="slate" />
          <StatCard label="Available Now" value={available} icon="🟢" color="green" />
          <StatCard label="On active task" value={busy} icon="🔵" color="blue" />
          <StatCard label="Offline/On Break" value={offline} icon="🟡" color="amber" />
        </div>

        {/* Workers List Section */}
        <SectionCard>
          {/* Status Tabs */}
          <div className="flex bg-slate-100 p-1 rounded-xl w-fit m-4">
            {[
              { value: 'all',       label: 'All' },
              { value: 'available', label: 'Available' },
              { value: 'busy',      label: 'Busy' },
              { value: 'offline',   label: 'Offline / Break' },
            ].map(t => (
              <button
                key={t.value}
                onClick={() => setFilterStatus(t.value)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all
                  ${filterStatus === t.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Table */}
          {workers.length === 0 ? (
            <EmptyState icon="👷" title="No workers found" subtitle="No registered workers match the selected status." />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Worker Name</th>
                    <th>Employee ID</th>
                    <th>Phone</th>
                    <th>Zone</th>
                    <th>Status</th>
                    <th>Tasks Completed</th>
                  </tr>
                </thead>
                <tbody>
                  {workers.map(w => (
                    <tr key={w._id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-sm">
                            {w.name?.[0]}
                          </div>
                          <span className="font-semibold text-slate-800">{w.name}</span>
                        </div>
                      </td>
                      <td className="text-slate-500 text-sm font-mono">{w.employeeId || 'EMP-XXXX'}</td>
                      <td className="text-slate-600 text-sm">{w.phone || 'No phone'}</td>
                      <td>
                        <span className="px-2.5 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold uppercase tracking-wider">
                          {w.zone || 'General'}
                        </span>
                      </td>
                      <td>
                        <WorkerStatusBadge status={w.status} />
                      </td>
                      <td className="text-center">
                        <span className="font-bold text-indigo-600 text-sm">{w.tasksCompleted || 0}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </AuthorityLayout>
  )
}
