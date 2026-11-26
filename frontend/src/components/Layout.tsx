import { NavLink, Outlet, useLocation } from 'react-router';
import { Icon, type IconName } from './Icon';

const SECTIONS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard' },
  { to: '/organizations', label: 'Organizations', icon: 'organizations' },
  { to: '/contacts', label: 'Contacts', icon: 'contacts' },
  { to: '/deals', label: 'Deals', icon: 'deals' },
  { to: '/pipeline', label: 'Pipeline', icon: 'pipeline' },
];

export function Layout() {
  const { pathname } = useLocation();
  const fullHeight = pathname === '/pipeline';
  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="sidebar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              A
            </span>
            Accountable
          </div>
          <nav aria-label="Sections">
            {SECTIONS.map((s) => (
              <NavLink key={s.to} to={s.to} end={s.to === '/'}>
                <Icon name={s.icon} size={20} />
                <span>{s.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>
      <main id="main" tabIndex={-1} className={fullHeight ? 'content full-height' : 'content'}>
        <Outlet />
      </main>
    </div>
  );
}
