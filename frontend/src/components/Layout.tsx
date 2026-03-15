import { Outlet, NavLink } from 'react-router-dom'
import { LayoutDashboard, Settings } from 'lucide-react'
import { format } from 'date-fns'

const styles: Record<string, React.CSSProperties> = {
  shell: {
    display: 'grid',
    gridTemplateColumns: '56px 1fr',
    minHeight: '100vh',
    background: 'var(--bg)',
  },
  sidebar: {
    background: 'var(--bg2)',
    borderRight: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    paddingTop: '1.5rem',
    paddingBottom: '1.5rem',
    gap: '8px',
    position: 'sticky' as const,
    top: 0,
    height: '100vh',
  },
  logo: {
    width: 32,
    height: 32,
    background: 'var(--accent)',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '1rem',
    flexShrink: 0,
  },
  logoText: {
    fontFamily: 'var(--mono)',
    fontSize: 14,
    fontWeight: 500,
    color: '#0f0f0f',
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--text3)',
    transition: 'background 0.15s, color 0.15s',
  },
  spacer: { flex: 1 },
  main: {
    overflow: 'auto',
    background: 'var(--bg)',
  },
}

export default function Layout() {
  return (
    <div style={styles.shell}>
      <aside style={styles.sidebar}>
        <div style={styles.logo}>
          <span style={styles.logoText}>TD</span>
        </div>
        <NavLink
          to="/"
          end
          style={({ isActive }) => ({
            ...styles.navBtn,
            background: isActive ? 'var(--bg3)' : 'transparent',
            color: isActive ? 'var(--accent)' : 'var(--text3)',
          })}
          title="Dashboard"
        >
          <LayoutDashboard size={18} />
        </NavLink>
        <NavLink
          to="/settings"
          style={({ isActive }) => ({
            ...styles.navBtn,
            background: isActive ? 'var(--bg3)' : 'transparent',
            color: isActive ? 'var(--accent)' : 'var(--text3)',
          })}
          title="Settings"
        >
          <Settings size={18} />
        </NavLink>
        <div style={styles.spacer} />
        <span style={{
          fontFamily: 'var(--mono)',
          fontSize: 9,
          color: 'var(--text3)',
          writingMode: 'vertical-rl',
          transform: 'rotate(180deg)',
          letterSpacing: '0.08em',
        }}>
          {format(new Date(), 'EEE dd MMM').toUpperCase()}
        </span>
      </aside>
      <main style={styles.main}>
        <Outlet />
      </main>
    </div>
  )
}
