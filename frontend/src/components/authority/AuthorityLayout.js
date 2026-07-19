import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import useAuthStore from '../../context/authStore'
import toast from 'react-hot-toast'

const NAV = [
  { href: '/authority/dashboard', label: 'Dashboard',      icon: '📊' },
  { href: '/authority/complaints',label: 'Manage Reports',  icon: '📋' },
  { href: '/authority/workforce', label: 'Workforce',       icon: '👷' },
  { href: '/authority/analytics', label: 'Analytics',       icon: '📈' },
]

export default function AuthorityLayout({ children }) {
  const router   = useRouter()
  const { user, logout } = useAuthStore()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    toast.success('Signed out')
    router.push('/login')
  }

  const Sidebar = () => (
    <aside className="flex flex-col h-full bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900 w-[260px]">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-indigo-900/50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-xl">🌿</div>
          <div>
            <div className="text-white font-bold text-base leading-none">SwachhaNet</div>
            <div className="text-indigo-300 text-xs mt-0.5">Authority Portal</div>
          </div>
        </div>
      </div>

      {/* User card */}
      <div className="px-4 py-3 mx-3 mt-3 bg-white/10 rounded-xl border border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-indigo-600 border-2 border-indigo-400 flex items-center justify-center font-bold text-white text-sm flex-shrink-0">
            {user?.name?.[0] || 'A'}
          </div>
          <div className="min-w-0">
            <div className="text-white text-sm font-semibold truncate">{user?.name}</div>
            <div className="text-indigo-300 text-xs truncate">{user?.wardName || 'Ward Officer'}</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {NAV.map(n => {
          const active = router.pathname === n.href || router.pathname.startsWith(n.href + '/')
          return (
            <Link key={n.href} href={n.href}
              className={`nav-item ${active ? 'bg-indigo-600/30 text-white font-semibold' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="text-lg leading-none">{n.icon}</span>
              <span>{n.label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="px-3 py-3 border-t border-indigo-950 space-y-0.5">
        <button onClick={handleLogout} className="nav-item text-slate-300 hover:bg-white/5 hover:text-white w-full text-left font-semibold">
          <span className="text-lg">🚪</span><span>Sign Out</span>
        </button>
      </div>
    </aside>
  )

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-shrink-0">
        <Sidebar />
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 z-50">
            <Sidebar />
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top header (mobile + desktop) */}
        <header className="h-16 bg-white border-b border-slate-100 flex items-center justify-between px-4 lg:px-6 flex-shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden btn-ghost btn-sm p-2 rounded-lg">
              ☰
            </button>
            <div className="hidden lg:block">
              <h1 className="text-base font-semibold text-slate-800">
                {NAV.find(n => router.pathname.startsWith(n.href))?.label || 'SwachhaNet'}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-3 py-1 bg-indigo-50 border border-indigo-100 rounded-lg text-indigo-700 font-semibold text-xs uppercase tracking-wide">
              {user?.wardName || 'Ward Officer'}
            </div>
            <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-semibold text-sm">
              {user?.name?.[0] || 'A'}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto p-4 lg:p-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
