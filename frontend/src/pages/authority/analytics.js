import AuthorityLayout from '../../components/authority/AuthorityLayout'
import { StatCard, SectionCard } from '../../components/ui'

export default function AuthorityAnalyticsPage() {
  const categories = [
    { name: 'Plastic', count: 42, pct: 45, color: 'bg-indigo-600' },
    { name: 'Dry Recyclable', count: 28, pct: 30, color: 'bg-blue-500' },
    { name: 'Wet Waste', count: 18, pct: 19, color: 'bg-green-500' },
    { name: 'Hazardous', count: 5, pct: 6, color: 'bg-red-500' },
  ]

  const months = [
    { month: 'Jan', value: 30 },
    { month: 'Feb', value: 45 },
    { month: 'Mar', value: 35 },
    { month: 'Apr', value: 60 },
    { month: 'May', value: 50 },
    { month: 'Jun', value: 75 },
  ]

  const maxVal = Math.max(...months.map(m => m.value))

  return (
    <AuthorityLayout>
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">Analytics & Trends</h1>
            <p className="page-sub">Data insights and waste generation metrics for your ward</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard label="Avg. Resolution Time" value="4.2 Hrs" icon="⚡" color="green" />
          <StatCard label="Compliance Rate" value="94.2%" icon="📈" color="blue" />
          <StatCard label="Recycling Efficiency" value="76%" icon="♻️" color="indigo" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Waste Generation Trend Chart */}
          <SectionCard title="Monthly Waste Generation (Tons)" subtitle="Historical overview of waste collected per month">
            <div className="p-6">
              <div className="h-64 flex items-end justify-between gap-4 pt-4 border-b border-slate-200">
                {months.map(m => {
                  const height = `${(m.value / maxVal) * 80}%`
                  return (
                    <div key={m.month} className="flex-1 flex flex-col items-center gap-2 group">
                      <div className="text-xxs font-bold text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
                        {m.value}T
                      </div>
                      <div
                        className="w-full bg-gradient-to-t from-indigo-500 to-indigo-600 rounded-t-lg transition-all duration-500 hover:from-indigo-600 hover:to-indigo-700 cursor-pointer shadow-sm"
                        style={{ height }}
                      />
                      <span className="text-xs text-slate-400 font-semibold mt-1">{m.month}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </SectionCard>

          {/* Waste Type Distribution */}
          <SectionCard title="Waste Classification Breakdown" subtitle="Distribution of waste categories processed in this ward">
            <div className="p-6 space-y-5">
              {categories.map(c => (
                <div key={c.name} className="space-y-2">
                  <div className="flex justify-between items-center text-sm">
                    <span className="font-semibold text-slate-700">{c.name}</span>
                    <span className="text-slate-500 font-medium">{c.count} Tons ({c.pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div className={`${c.color} h-full rounded-full`} style={{ width: `${c.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>
    </AuthorityLayout>
  )
}
