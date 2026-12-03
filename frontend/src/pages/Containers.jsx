
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiBox,
  FiRefreshCw,
  FiPlay,
  FiSquare,
  FiRotateCw,
  FiActivity,
  FiCpu,
  FiDatabase,
  FiX,
  FiAlertCircle,
  FiClock,
  FiCheckCircle,
  FiShield,
  FiSearch,
  FiServer,
  FiChevronRight,
} from "react-icons/fi";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import {
  getDockerContainers,
  getContainerStats,
  getContainerHistory,
  startContainer,
  stopContainer,
  restartContainer,
} from "../services/api";

const panel =
  "rounded-2xl border border-slate-800 bg-[#111c30]";

const tooltipStyle = {
  backgroundColor: "#111c30",
  border: "1px solid #334155",
  borderRadius: "10px",
  color: "#e2e8f0",
};

const formatBytes = (bytes = 0) => {
  const value = Number(bytes) || 0;

  if (value <= 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(value) / Math.log(1024)),
    units.length - 1
  );

  return `${(value / 1024 ** index).toFixed(2)} ${units[index]}`;
};

const formatRate = (value = 0) => {
  const number = Number(value) || 0;

  if (number >= 1024 * 1024) {
    return `${(number / (1024 * 1024)).toFixed(2)} MB/s`;
  }

  if (number >= 1024) {
    return `${(number / 1024).toFixed(2)} KB/s`;
  }

  return `${number.toFixed(1)} B/s`;
};

const formatDate = (date) => {
  if (!date) return "Unavailable";

  const parsed = new Date(date);

  return Number.isNaN(parsed.getTime())
    ? "Unavailable"
    : parsed.toLocaleString();
};

const formatUptime = (startedAt, status) => {
  if (status !== "running" || !startedAt) return "Not running";

  const start = new Date(startedAt);

  if (Number.isNaN(start.getTime())) return "Unavailable";

  const elapsed = Math.max(0, Date.now() - start.getTime());
  const days = Math.floor(elapsed / 86400000);
  const hours = Math.floor((elapsed % 86400000) / 3600000);
  const minutes = Math.floor((elapsed % 3600000) / 60000);

  if (days) return `${days}d ${hours}h ${minutes}m`;
  if (hours) return `${hours}h ${minutes}m`;

  return `${minutes}m`;
};

const healthConfig = {
  healthy: {
    label: "Healthy",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    icon: FiCheckCircle,
  },
  unhealthy: {
    label: "Unhealthy",
    color: "text-red-400",
    bg: "bg-red-500/10",
    icon: FiAlertCircle,
  },
  starting: {
    label: "Starting",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    icon: FiClock,
  },
  not_configured: {
    label: "Not configured",
    color: "text-slate-400",
    bg: "bg-slate-700/40",
    icon: FiShield,
  },
};

function StatusBadge({ status }) {
  const running = status === "running";

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
        running
          ? "bg-emerald-500/10 text-emerald-400"
          : "bg-slate-700/50 text-slate-400"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          running ? "bg-emerald-400" : "bg-slate-500"
        }`}
      />
      {status || "unknown"}
    </span>
  );
}

function HealthBadge({ health }) {
  const config = healthConfig[health] || healthConfig.not_configured;
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${config.color} ${config.bg}`}
    >
      <Icon size={13} />
      {config.label}
    </span>
  );
}

function SummaryCard({ title, value, subtitle, icon: Icon, color }) {
  return (
    <div className={`${panel} p-5 transition hover:border-slate-700`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-400">{title}</p>
        <div className={`rounded-xl bg-slate-800/80 p-3 ${color}`}>
          <Icon size={19} />
        </div>
      </div>

      <p className="mt-4 text-3xl font-bold tracking-tight text-white">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function ProgressBar({ value, color }) {
  const safeValue = Math.min(Math.max(Number(value) || 0, 0), 100);

  return (
    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
      <div
        className={`h-full rounded-full transition-all duration-500 ${color}`}
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}

function MetricPanel({ title, value, subtitle, icon: Icon, color }) {
  return (
    <div className={`${panel} p-5`}>
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <Icon className={color} size={19} />
      </div>

      <p className="mt-4 text-2xl font-bold text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function AlertMessage({ children, danger = false }) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
        danger
          ? "border-red-500/20 bg-red-500/10 text-red-300"
          : "border-amber-500/20 bg-amber-500/10 text-amber-300"
      }`}
    >
      <FiAlertCircle className="mt-0.5 shrink-0" size={17} />
      <div>{children}</div>
    </div>
  );
}

function SectionHeading({ title, subtitle, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        {subtitle && (
          <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  );
}

function Containers() {
  const [containers, setContainers] = useState([]);
  const [selected, setSelected] = useState(null);

  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyHours, setHistoryHours] = useState(1);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedId = selected?.id;
  const selectedStatus = selected?.status;

  // Container inventory

  const loadContainers = useCallback(async () => {
    try {
      const response = await getDockerContainers();
      const data = response.data.containers || [];

      setContainers(data);

      setSelected((current) => {
        if (!current) return null;
        return data.find((item) => item.id === current.id) || null;
      });

      setError("");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to connect to the NEXUS backend."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Live container statistics

  const loadStats = useCallback(async (id) => {
    try {
      setStatsLoading(true);
      const response = await getContainerStats(id);
      setStats(response.data);
    } catch (err) {
      setStats(null);
      console.error("Container statistics error:", err);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  // Historical container metrics

  const loadHistory = useCallback(async (id, hours) => {
    try {
      setHistoryLoading(true);
      setHistoryError("");

      const response = await getContainerHistory(id, hours);
      const raw = response.data.history || [];

      const formatted = raw.map((point, index) => {
        const previous = raw[index - 1];

        const elapsed = previous
          ? point.timestamp - previous.timestamp
          : 0;

        const rxDifference = previous
          ? point.network_rx_bytes - previous.network_rx_bytes
          : 0;

        const txDifference = previous
          ? point.network_tx_bytes - previous.network_tx_bytes
          : 0;

        return {
          ...point,
          time: new Date(point.timestamp * 1000).toLocaleTimeString(
            [],
            { hour: "2-digit", minute: "2-digit" }
          ),
          cpu: Number(point.cpu_percent) || 0,
          memory: Number(point.memory_percent) || 0,
          networkRxRate:
            elapsed > 0 && rxDifference >= 0
              ? rxDifference / elapsed
              : 0,
          networkTxRate:
            elapsed > 0 && txDifference >= 0
              ? txDifference / elapsed
              : 0,
        };
      });

      setHistory(formatted);
    } catch (err) {
      setHistory([]);
      setHistoryError(
        err.response?.data?.detail ||
          "Unable to load historical metrics."
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  // Automatic inventory refresh

  useEffect(() => {
    loadContainers();

    const interval = setInterval(loadContainers, 15000);
    return () => clearInterval(interval);
  }, [loadContainers]);

  // Live statistics refresh

  useEffect(() => {
    if (!selectedId || selectedStatus !== "running") {
      setStats(null);
      return;
    }

    loadStats(selectedId);

    const interval = setInterval(
      () => loadStats(selectedId),
      5000
    );

    return () => clearInterval(interval);
  }, [selectedId, selectedStatus, loadStats]);

  // Historical data refresh

  useEffect(() => {
    if (!selectedId || selectedStatus !== "running") {
      setHistory([]);
      return;
    }

    loadHistory(selectedId, historyHours);

    const interval = setInterval(
      () => loadHistory(selectedId, historyHours),
      15000
    );

    return () => clearInterval(interval);
  }, [selectedId, selectedStatus, historyHours, loadHistory]);

  // Summary calculations

  const runningCount = containers.filter(
    (item) => item.status === "running"
  ).length;

  const stoppedCount = containers.length - runningCount;

  const healthyCount = containers.filter(
    (item) => item.health === "healthy"
  ).length;

  const unhealthyContainers = containers.filter(
    (item) => item.health === "unhealthy"
  );

  const restartedContainers = containers.filter(
    (item) => Number(item.restart_count) > 0
  );

  // Search and filtering

  const filteredContainers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return containers.filter((container) => {
      const image = Array.isArray(container.image)
        ? container.image.join(" ")
        : container.image || "";

      const matchesSearch =
        !query ||
        container.name?.toLowerCase().includes(query) ||
        container.id?.toLowerCase().includes(query) ||
        image.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "running" &&
          container.status === "running") ||
        (statusFilter === "stopped" &&
          container.status !== "running");

      return matchesSearch && matchesStatus;
    });
  }, [containers, search, statusFilter]);

  // Container lifecycle actions

  const performAction = async (container, action) => {
    const actionMap = {
      start: startContainer,
      stop: stopContainer,
      restart: restartContainer,
    };

    try {
      setBusyId(container.id);
      setNotice("");
      setError("");

      await actionMap[action](container.id);

      setNotice(
        `${container.name}: ${action} action completed successfully.`
      );

      setSelected(null);
      setStats(null);
      setHistory([]);

      await loadContainers();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          `Failed to ${action} container.`
      );
    } finally {
      setBusyId(null);
    }
  };

  const openDetails = (container) => {
    setSelected(container);
    setStats(null);
    setHistory([]);
    setHistoryError("");
  };

  const closeDetails = () => {
    setSelected(null);
    setStats(null);
    setHistory([]);
  };

  const getImageName = (container) =>
    Array.isArray(container.image)
      ? container.image[0] || "Unknown image"
      : container.image || "Unknown image";

  return (
    <div className="space-y-8">

      {/* Page heading */}

      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-cyan-400">
            <FiBox size={14} />
            Docker Management
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Containers
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Monitor container health, performance and lifecycle.
          </p>
        </div>

        <button
          type="button"
          onClick={loadContainers}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:opacity-50"
        >
          <FiRefreshCw className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </section>

      {/* Notifications */}

      {error && (
        <AlertMessage danger>{error}</AlertMessage>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          <div className="flex items-center gap-2">
            <FiCheckCircle />
            {notice}
          </div>
        </div>
      )}

      {/* Summary cards */}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Containers"
          value={containers.length}
          subtitle="Docker inventory"
          icon={FiBox}
          color="text-cyan-400"
        />

        <SummaryCard
          title="Running"
          value={runningCount}
          subtitle="Currently active"
          icon={FiActivity}
          color="text-emerald-400"
        />

        <SummaryCard
          title="Stopped"
          value={stoppedCount}
          subtitle="Currently inactive"
          icon={FiSquare}
          color="text-amber-400"
        />

        <SummaryCard
          title="Unhealthy"
          value={unhealthyContainers.length}
          subtitle="Failed health checks"
          icon={FiAlertCircle}
          color="text-red-400"
        />
      </section>

      {/* Health overview */}

      <section className={`${panel} p-5`}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-white">
              Container health
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Docker health-check information
            </p>
          </div>

          <FiShield className="text-cyan-400" size={20} />
        </div>

        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          {[
            {
              label: "Healthy",
              value: healthyCount,
              color: "text-emerald-400",
            },
            {
              label: "Unhealthy",
              value: unhealthyContainers.length,
              color: "text-red-400",
            },
            {
              label: "Restarted",
              value: restartedContainers.length,
              color: "text-amber-400",
            },
            {
              label: "No health check",
              value: containers.filter(
                (item) =>
                  !item.health ||
                  item.health === "not_configured"
              ).length,
              color: "text-slate-300",
            },
          ].map((item) => (
            <div key={item.label}>
              <p className={`text-2xl font-bold ${item.color}`}>
                {item.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {item.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Important alerts */}

      {(unhealthyContainers.length > 0 ||
        stoppedCount > 0 ||
        restartedContainers.length > 0) && (
        <section className="space-y-3">
          <SectionHeading
            title="Attention required"
            subtitle="Container lifecycle and health observations"
          />

          {unhealthyContainers.length > 0 && (
            <AlertMessage danger>
              <p className="font-semibold">
                Unhealthy containers detected
              </p>
              <p className="mt-1 text-xs opacity-80">
                {unhealthyContainers
                  .map((item) => item.name)
                  .join(", ")}
              </p>
            </AlertMessage>
          )}

          {stoppedCount > 0 && (
            <AlertMessage>
              <p className="font-semibold">
                {stoppedCount} stopped container
                {stoppedCount !== 1 ? "s" : ""} detected
              </p>
              <p className="mt-1 text-xs opacity-80">
                Some containers may have been stopped intentionally.
                Review their status before taking action.
              </p>
            </AlertMessage>
          )}

          {restartedContainers.length > 0 && (
            <AlertMessage>
              <p className="font-semibold">
                Container restart history detected
              </p>
              <p className="mt-1 text-xs opacity-80">
                {restartedContainers
                  .map(
                    (item) =>
                      `${item.name} (${item.restart_count} restarts)`
                  )
                  .join(", ")}
              </p>
            </AlertMessage>
          )}
        </section>
      )}

      {/* Container inventory */}

      <section className={`${panel} overflow-hidden`}>
        <div className="flex flex-col gap-4 border-b border-slate-800 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-semibold text-white">
              Container inventory
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {filteredContainers.length} of {containers.length} containers
              · Auto-refresh every 15 seconds
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <FiSearch
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                size={16}
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search containers..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2.5 pl-9 pr-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-500 sm:w-56"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-300 outline-none focus:border-cyan-500"
            >
              <option value="all">All containers</option>
              <option value="running">Running</option>
              <option value="stopped">Stopped</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">
            <FiRefreshCw className="mx-auto mb-3 animate-spin" size={22} />
            Loading Docker containers...
          </div>
        ) : filteredContainers.length === 0 ? (
          <div className="p-12 text-center">
            <FiBox className="mx-auto mb-3 text-3xl text-slate-600" />
            <p className="font-medium text-white">
              No containers found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try changing your search or status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-900/60 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-4">Container</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Health</th>
                  <th className="px-5 py-4">Restarts</th>
                  <th className="px-5 py-4">Uptime</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800/80">
                {filteredContainers.map((container) => (
                  <tr
                    key={container.id}
                    className={`transition hover:bg-slate-800/30 ${
                      selectedId === container.id
                        ? "bg-cyan-500/[0.04]"
                        : ""
                    }`}
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-slate-800 p-2 text-cyan-400">
                          <FiBox size={17} />
                        </div>

                        <div className="min-w-0">
                          <p className="font-semibold text-white">
                            {container.name}
                          </p>
                          <p className="mt-1 max-w-[220px] truncate text-xs text-slate-500">
                            {getImageName(container)}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={container.status} />
                    </td>

                    <td className="px-5 py-4">
                      <HealthBadge health={container.health} />
                    </td>

                    <td className="px-5 py-4 font-medium text-slate-300">
                      {container.restart_count ?? 0}
                    </td>

                    <td className="px-5 py-4 text-xs text-slate-400">
                      {formatUptime(
                        container.started_at,
                        container.status
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {container.status === "running" ? (
                          <>
                            <button
                              type="button"
                              title="Stop container"
                              aria-label={`Stop ${container.name}`}
                              disabled={busyId === container.id}
                              onClick={() =>
                                performAction(container, "stop")
                              }
                              className="rounded-lg bg-amber-500/10 p-2.5 text-amber-400 transition hover:bg-amber-500/20 disabled:opacity-40"
                            >
                              <FiSquare size={15} />
                            </button>

                            <button
                              type="button"
                              title="Restart container"
                              aria-label={`Restart ${container.name}`}
                              disabled={busyId === container.id}
                              onClick={() =>
                                performAction(container, "restart")
                              }
                              className="rounded-lg bg-cyan-500/10 p-2.5 text-cyan-400 transition hover:bg-cyan-500/20 disabled:opacity-40"
                            >
                              <FiRotateCw size={15} />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            title="Start container"
                            aria-label={`Start ${container.name}`}
                            disabled={busyId === container.id}
                            onClick={() =>
                              performAction(container, "start")
                            }
                            className="rounded-lg bg-emerald-500/10 p-2.5 text-emerald-400 transition hover:bg-emerald-500/20 disabled:opacity-40"
                          >
                            <FiPlay size={15} />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openDetails(container)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-cyan-500/40 hover:bg-slate-800 hover:text-white"
                        >
                          Details
                          <FiChevronRight size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Selected container details */}

      {selected && (
        <section className="space-y-6">

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
                Container inspection
              </p>
              <h2 className="mt-1 text-xl font-bold text-white">
                {selected.name}
              </h2>
              <p className="mt-1 font-mono text-xs text-slate-500">
                ID: {selected.id}
              </p>
            </div>

            <button
              type="button"
              onClick={closeDetails}
              aria-label="Close container details"
              className="rounded-xl border border-slate-700 p-2.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <FiX size={18} />
            </button>
          </div>

          {/* Lifecycle information */}

          <div className={`${panel} p-5`}>
            <div className="mb-5 flex items-center gap-2">
              <FiServer className="text-cyan-400" />
              <h3 className="font-semibold text-white">
                Lifecycle information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Container status</p>
                <div className="mt-2">
                  <StatusBadge status={selected.status} />
                </div>
              </div>

              <div>
                <p className="text-xs text-slate-500">Docker health</p>
                <div className="mt-2">
                  <HealthBadge health={selected.health} />
                </div>
              </div>

              <div>
                <p className="text-xs text-slate-500">Restart count</p>
                <p className="mt-2 font-semibold text-white">
                  {selected.restart_count ?? 0}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Current uptime</p>
                <p className="mt-2 font-semibold text-white">
                  {formatUptime(selected.started_at, selected.status)}
                </p>
              </div>

              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Docker image</p>
                <p className="mt-2 break-all text-sm text-white">
                  {getImageName(selected)}
                </p>
              </div>

              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Created at</p>
                <p className="mt-2 text-sm text-white">
                  {formatDate(selected.created)}
                </p>
              </div>

              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Started at</p>
                <p className="mt-2 text-sm text-white">
                  {formatDate(selected.started_at)}
                </p>
              </div>
            </div>
          </div>

          {selected.status === "running" ? (
            <>
              {/* Live metrics */}

              <SectionHeading
                title="Live performance"
                subtitle={
                  statsLoading
                    ? "Updating container statistics..."
                    : "Container resource utilization · Refreshes every 5 seconds"
                }
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <MetricPanel
                  title="CPU Usage"
                  value={
                    stats ? `${stats.cpu_usage_percent}%` : "Loading..."
                  }
                  subtitle="Current CPU utilization"
                  icon={FiCpu}
                  color="text-cyan-400"
                />

                <MetricPanel
                  title="Memory Usage"
                  value={
                    stats
                      ? `${stats.memory_usage_percent}%`
                      : "Loading..."
                  }
                  subtitle={
                    stats
                      ? `${formatBytes(stats.memory_usage_bytes)} used`
                      : "Current memory utilization"
                  }
                  icon={FiDatabase}
                  color="text-purple-400"
                />

                <MetricPanel
                  title="Network Received"
                  value={
                    stats
                      ? formatBytes(stats.network_receive_bytes)
                      : "Loading..."
                  }
                  subtitle="Cumulative received data"
                  icon={FiActivity}
                  color="text-emerald-400"
                />
              </div>

              {/* Resource bars */}

              <div className={`${panel} p-5`}>
                <div className="mb-5 flex items-center justify-between">
                  <h3 className="font-semibold text-white">
                    Resource utilization
                  </h3>
                  <span className="text-xs text-slate-500">
                    Live metrics
                  </span>
                </div>

                <div className="space-y-6">
                  <div>
                    <div className="mb-2 flex justify-between text-sm">
                      <span className="text-slate-400">CPU</span>
                      <span className="font-medium text-cyan-400">
                        {stats?.cpu_usage_percent ?? 0}%
                      </span>
                    </div>
                    <ProgressBar
                      value={stats?.cpu_usage_percent}
                      color="bg-cyan-400"
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex justify-between text-sm">
                      <span className="text-slate-400">Memory</span>
                      <span className="font-medium text-purple-400">
                        {stats?.memory_usage_percent ?? 0}%
                      </span>
                    </div>
                    <ProgressBar
                      value={stats?.memory_usage_percent}
                      color="bg-purple-400"
                    />
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-800 pt-5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">
                      Network received
                    </p>
                    <p className="mt-1 font-semibold text-white">
                      {formatBytes(stats?.network_receive_bytes)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Network transmitted
                    </p>
                    <p className="mt-1 font-semibold text-white">
                      {formatBytes(stats?.network_transmit_bytes)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Historical performance */}

              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      Historical performance
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Recorded container metrics over time
                    </p>
                  </div>

                  <div className="flex gap-2">
                    {[1, 6, 24].map((hours) => (
                      <button
                        type="button"
                        key={hours}
                        onClick={() => setHistoryHours(hours)}
                        className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                          historyHours === hours
                            ? "bg-cyan-500 text-slate-950"
                            : "border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                        }`}
                      >
                        {hours}h
                      </button>
                    ))}
                  </div>
                </div>

                {historyError && (
                  <AlertMessage danger>
                    {historyError}
                  </AlertMessage>
                )}

                {historyLoading && history.length === 0 ? (
                  <div className={`${panel} p-10 text-center text-sm text-slate-400`}>
                    Loading historical metrics...
                  </div>
                ) : history.length === 0 ? (
                  <div className={`${panel} p-10 text-center`}>
                    <FiActivity className="mx-auto mb-3 text-3xl text-slate-600" />
                    <p className="font-medium text-white">
                      No historical data available yet
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      Metrics will appear as the NEXUS collector records samples.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className={`${panel} p-5`}>
                      <h3 className="mb-5 font-semibold text-white">
                        CPU and memory usage
                      </h3>

                      <div className="h-[280px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={history}>
                            <CartesianGrid
                              stroke="#334155"
                              strokeDasharray="3 3"
                            />
                            <XAxis
                              dataKey="time"
                              stroke="#64748b"
                              tick={{ fontSize: 11 }}
                            />
                            <YAxis
                              stroke="#64748b"
                              tick={{ fontSize: 11 }}
                              domain={[0, "auto"]}
                              unit="%"
                            />
                            <Tooltip
                              contentStyle={tooltipStyle}
                              formatter={(value) => [
                                `${Number(value).toFixed(2)}%`,
                              ]}
                            />
                            <Legend />
                            <Line
                              type="monotone"
                              dataKey="cpu"
                              name="CPU"
                              stroke="#22d3ee"
                              strokeWidth={2}
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="memory"
                              name="Memory"
                              stroke="#a78bfa"
                              strokeWidth={2}
                              dot={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className={`${panel} p-5`}>
                      <h3 className="mb-5 font-semibold text-white">
                        Network throughput
                      </h3>

                      <div className="h-[280px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={history}>
                            <CartesianGrid
                              stroke="#334155"
                              strokeDasharray="3 3"
                            />
                            <XAxis
                              dataKey="time"
                              stroke="#64748b"
                              tick={{ fontSize: 11 }}
                            />
                            <YAxis
                              stroke="#64748b"
                              tick={{ fontSize: 11 }}
                              tickFormatter={formatRate}
                            />
                            <Tooltip
                              contentStyle={tooltipStyle}
                              formatter={(value) => [
                                formatRate(Number(value)),
                              ]}
                            />
                            <Legend />
                            <Line
                              type="monotone"
                              dataKey="networkRxRate"
                              name="Receive"
                              stroke="#34d399"
                              strokeWidth={2}
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="networkTxRate"
                              name="Transmit"
                              stroke="#fb923c"
                              strokeWidth={2}
                              dot={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500">
                      Showing {history.length} recorded samples.
                      Historical data begins when the NEXUS collector starts.
                    </p>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className={`${panel} p-8 text-center`}>
              <FiAlertCircle className="mx-auto mb-3 text-3xl text-amber-400" />

              <h3 className="font-semibold text-white">
                Container is not running
              </h3>

              <p className="mt-2 text-sm text-slate-400">
                Start this container to view live and historical performance.
              </p>

              <button
                type="button"
                onClick={() => performAction(selected, "start")}
                disabled={busyId === selected.id}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <FiPlay />
                {busyId === selected.id ? "Starting..." : "Start Container"}
              </button>
            </div>
          )}
        </section>
      )}

      <p className="text-center text-xs text-slate-600">
        NEXUS · Container monitoring and lifecycle management
      </p>
    </div>
  );
}

export default Containers;
