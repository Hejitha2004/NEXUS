
import { NavLink, Outlet } from "react-router-dom";
import {
  FiActivity,
  FiBox,
  FiServer,
  FiWifi,
  FiShield,
  FiLayers,
} from "react-icons/fi";

const navigation = [
  { name: "Overview", path: "/", icon: FiActivity },
  { name: "Containers", path: "/containers", icon: FiBox },
  { name: "Infrastructure", path: "/infrastructure", icon: FiServer },
  { name: "Network", path: "/network", icon: FiWifi },
  { name: "Monitoring", path: "/monitoring", icon: FiShield },
];

function NavigationLink({ item }) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.path}
      end={item.path === "/"}
      className={({ isActive }) =>
        `group relative flex shrink-0 items-center gap-2.5 rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-200 ${
          isActive
            ? "bg-cyan-500/10 text-cyan-400"
            : "text-slate-400 hover:bg-slate-800/70 hover:text-white"
        }`
      }
    >
      <Icon size={17} />
      {item.name}
    </NavLink>
  );
}

function Layout() {
  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-200">

      {/* Application Header */}

      <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#0b1120]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1800px] items-center justify-between gap-5 px-5 sm:px-8 lg:px-10">

          {/* Brand */}

          <div className="flex shrink-0 items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-500/10 text-cyan-400">
              <FiLayers size={21} />
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-[0.2em] text-white">
                NEXUS
              </h1>
              <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.17em] text-slate-500">
                Infrastructure Intelligence
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}

          <nav className="hidden items-center gap-1 lg:flex">
            {navigation.map((item) => (
              <NavigationLink key={item.path} item={item} />
            ))}
          </nav>

          {/* Workspace Status */}

          <div className="hidden shrink-0 items-center gap-2 rounded-full border border-slate-800 bg-slate-900/70 px-3 py-2 sm:flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>

            <span className="text-xs font-medium text-slate-300">
              Monitoring Workspace
            </span>
          </div>
        </div>

        {/* Mobile and Tablet Navigation */}

        <nav className="flex gap-2 overflow-x-auto border-t border-slate-800/70 px-4 py-2.5 lg:hidden sm:px-8">
          {navigation.map((item) => (
            <NavigationLink key={item.path} item={item} />
          ))}
        </nav>
      </header>

      {/* Main Application Content */}

      <main className="mx-auto min-h-[calc(100vh-150px)] w-full max-w-[1600px] px-4 py-7 sm:px-7 sm:py-9 lg:px-10 xl:px-12">
        <Outlet />
      </main>

      {/* Application Footer */}

      <footer className="border-t border-slate-800/80">
        <div className="mx-auto flex max-w-[1600px] flex-col justify-between gap-2 px-5 py-5 text-xs text-slate-500 sm:flex-row sm:px-8 lg:px-10">
          <p>
            © 2026 NEXUS Infrastructure Monitoring Platform
          </p>

          <p>
            Docker · Prometheus · Grafana · FastAPI · React
          </p>
        </div>
      </footer>
    </div>
  );
}

export default Layout;
