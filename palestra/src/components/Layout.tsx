import { NavLink, Outlet } from 'react-router-dom'

const navItems = [
  { to: '/', label: 'Scadenze', icon: '⏰' },
  { to: '/clienti', label: 'Clienti', icon: '👥' },
  { to: '/impostazioni', label: 'Impostazioni', icon: '⚙️' },
]

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] shadow-sm">
        <h1 className="text-base font-semibold text-slate-900">🏋️ Palestra</h1>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 pb-24">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-10 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-2xl grid-cols-3">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
                  isActive ? 'text-brand-600' : 'text-slate-500'
                }`
              }
            >
              <span className="text-lg leading-none">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
