
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import {
  FiActivity,
  FiArrowDown,
  FiArrowUp,
  FiBox,
  FiCpu,
  FiDatabase,
  FiHardDrive,
  FiRefreshCw,
  FiServer,
  FiTrendingUp,
  FiAlertTriangle,
  FiCheckCircle,
} from "react-icons/fi";

import {
  getMetricsOverview,
  getMonitoringTargets,
  getMetricsHistory,
  getDockerContainers,
  getContainerStats,
} from "../services/api";


const REFRESH_INTERVAL = 15000;

function formatBytes(value, perSecond = false) {
  let bytes = Number(value) || 0;

  const units = perSecond
    ? ["B/s", "KB/s", "MB/s", "GB/s"]
    : ["B", "KB", "MB", "GB"];

  let index = 0;

  while (bytes >= 1024 && index < units.length - 1) {
    bytes /= 1024;
    index++;
  }

  return `${bytes.toFixed(1)} ${units[index]}`;
}

function normalizeHistory(points) {
  if (!Array.isArray(points)) return [];

  return points.map((point, index) => {
    const timestamp = Number(point.timestamp);

    return {
      time: Number.isFinite(timestamp)
        ? new Date(timestamp * 1000).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        : `Point ${index + 1}`,
      value: Number(point.value) || 0,
    };
  });
}

function mergeHistory(cpu, memory) {
  const cpuPoints = normalizeHistory(cpu);
  const memoryPoints = normalizeHistory(memory);

  return cpuPoints.map((point, index) => ({
    time: point.time,
    cpu: point.value,
    memory: memoryPoints[index]?.value ?? 0,
  }));
}

function MetricCard({ title, value, unit, icon: Icon, color, subtitle }) {
  const numericValue = Number(value) || 0;
  const percentage = Math.min(Math.max(numericValue, 0), 100);

  const styles = {
    cyan: {
      icon: "bg-cyan-500/10 text-cyan-400",
      bar: "bg-cyan-400",
      value: "text-cyan-400",
    },
    violet: {
      icon: "bg-violet-500/10 text-violet-400",
      bar: "bg-violet-400",
      value: "text-violet-400",
    },
    amber: {
      icon: "bg-amber-500/10 text-amber-400",
      bar: "bg-amber-400",
      value: "text-amber-400",
    },
    emerald: {
      icon: "bg-emerald-500/10 text-emerald-400",
      bar: "bg-emerald-400",
      value: "text-emerald-400",
    },
  };

  const style = styles[color];

  return (
    <div className="rounded-xl border border-slate-800 bg-[#111c30] p-5 transition hover:border-slate-700">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-400">{title}</p>
        <div className={`rounded-lg p-2.5 ${style.icon}`}>
          <Icon size={19} />
        </div>
      </div>

      <div className="mt-5 flex items-baseline gap-1.5">
        <span className="text-3xl font-semibold tracking-tight text-white">
          {numericValue.toFixed(1)}
        </span>
        <span className="text-sm text-slate-500">{unit}</span>
      </div>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-700 ${style.bar}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      <p className="mt-3 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function SectionHeader({ title, subtitle, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h3 className="text-base font-semibold text-white">{title}</h3>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function ChartPanel({ title, subtitle, data, children }) {
  return (
    <section className="rounded-xl border border-slate-800 bg-[#111c30] p-5">
      <SectionHeader title={title} subtitle={subtitle} />

      {data.length > 0 ? (
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {children}
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-[260px] items-center justify-center rounded-lg bg-slate-900/40 text-sm text-slate-500">
          Collecting monitoring history...
        </div>
      )}
    </section>
  );
}

function StatusIndicator({ healthy }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
        healthy
          ? "bg-emerald-500/10 text-emerald-400"
          : "bg-red-500/10 text-red-400"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          healthy ? "bg-emerald-400" : "bg-red-400"
        }`}
      />
      {healthy ? "Operational" : "Unavailable"}
    </span>
  );
}

function UsageBar({ value, color }) {
  const percentage = Math.min(Math.max(Number(value) || 0, 0), 100);

  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
      <div
        className={`h-full rounded-full ${color}`}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}

export default function Overview() {
  const [metrics, setMetrics] = useState(null);
  const [targets, setTargets] = useState([]);
  const [containers, setContainers] = useState([]);
  const [history, setHistory] = useState({
    cpu: [],
    memory: [],
    rx: [],
    tx: [],
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [containerError, setContainerError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadDashboard = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);

    try {
      const [overview, targetData, historyData] = await Promise.all([
        getMetricsOverview(),
        getMonitoringTargets(),
        getMetricsHistory(1),
      ]);

      setMetrics(overview.data);
      setTargets(targetData.data.targets || []);

      const data = historyData.data.history || historyData.data;

      setHistory({
        cpu: data.cpu || [],
        memory: data.memory || [],
        rx: data.network_rx || [],
        tx: data.network_tx || [],
      });

      setLastUpdated(new Date());
      setError("");
    } catch (err) {
      console.error("Overview loading failed:", err);
      setError(
        "Unable to load infrastructure metrics. Check the backend and monitoring services."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadContainers = useCallback(async () => {
    try {
      const response = await getDockerContainers();
      const allContainers = response.data.containers || [];

      const running = allContainers.filter(
        (container) => container.status === "running"
      );

      const results = await Promise.allSettled(
        running.map(async (container) => {
          const response = await getContainerStats(container.id);

          return {
            ...container,
            cpu: Number(response.data.cpu_usage_percent) || 0,
            memory: Number(response.data.memory_usage_percent) || 0,
            memoryBytes: Number(response.data.memory_usage_bytes) || 0,
          };
        })
      );

      const successful = results
        .filter((result) => result.status === "fulfilled")
        .map((result) => result.value);

      setContainers(successful);

      setContainerError(
        running.length > 0 && successful.length === 0
          ? "Container statistics are currently unavailable."
          : ""
      );
    } catch (err) {
      console.error("Container loading failed:", err);
      setContainerError("Unable to retrieve Docker container information.");
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    loadContainers();

    const dashboardTimer = setInterval(
      () => loadDashboard(),
      REFRESH_INTERVAL
    );

    const containerTimer = setInterval(
      loadContainers,
      REFRESH_INTERVAL
    );

    return () => {
      clearInterval(dashboardTimer);
      clearInterval(containerTimer);
    };
  }, [loadDashboard, loadContainers]);

  const performanceData = useMemo(
    () => mergeHistory(history.cpu, history.memory),
    [history]
  );

  const networkData = useMemo(() => {
    const receive = normalizeHistory(history.rx);
    const transmit = normalizeHistory(history.tx);

    return receive.map((point, index) => ({
      time: point.time,
      receive: point.value,
      transmit: transmit[index]?.value ?? 0,
    }));
  }, [history]);

  const healthyTargets = targets.filter(
    (target) => target.health === "up"
  ).length;

  const totalTargets = targets.length;

  const failedTargets = totalTargets - healthyTargets;

  const topContainers = useMemo(
    () =>
      [...containers]
        .sort((a, b) => Math.max(b.cpu, b.memory) - Math.max(a.cpu, a.memory))
        .slice(0, 5),
    [containers]
  );

  const averageCpu = containers.length
    ? containers.reduce((sum, item) => sum + item.cpu, 0) / containers.length
    : 0;

  const averageMemory = containers.length
    ? containers.reduce((sum, item) => sum + item.memory, 0) / containers.length
    : 0;

  const highUsageCount = containers.filter(
    (item) => item.cpu >= 80 || item.memory >= 80
  ).length;

  if (loading && !metrics) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <FiRefreshCw className="mx-auto animate-spin text-3xl text-cyan-400" />
          <p className="mt-4 text-sm text-slate-400">
            Loading NEXUS infrastructure...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">

      {/* Page heading */}

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Live Infrastructure
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">
            Overview
          </h1>

          <p className="mt-1 text-sm text-slate-400">
            Monitor your infrastructure performance and container health.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="hidden text-xs text-slate-500 sm:block">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}

          <button
            onClick={() => {
              loadDashboard(true);
              loadContainers();
            }}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50"
          >
            <FiRefreshCw className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </header>

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-300">
          <FiAlertTriangle className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Main infrastructure metrics */}

      <section>
        <SectionHeader
          title="Infrastructure health"
          subtitle="Current host resource utilization"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="CPU utilization"
            value={metrics?.cpu_usage_percent}
            unit="%"
            icon={FiCpu}
            color="cyan"
            subtitle="Host processor usage"
          />

          <MetricCard
            title="Memory utilization"
            value={metrics?.memory_usage_percent}
            unit="%"
            icon={FiDatabase}
            color="violet"
            subtitle="Host memory usage"
          />

          <MetricCard
            title="Disk utilization"
            value={metrics?.disk_usage_percent}
            unit="%"
            icon={FiHardDrive}
            color="amber"
            subtitle="Root filesystem usage"
          />

          <MetricCard
            title="Monitoring targets"
            value={healthyTargets}
            unit={`/ ${totalTargets}`}
            icon={FiActivity}
            color="emerald"
            subtitle={
              failedTargets === 0
                ? "All monitoring targets operational"
                : `${failedTargets} target(s) need attention`
            }
          />
        </div>
      </section>

      {/* Performance charts */}

      <section>
        <SectionHeader
          title="Performance analytics"
          subtitle="Infrastructure trends over the last hour"
        />

        <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
          <ChartPanel
            title="CPU and memory"
            subtitle="Host resource utilization (%)"
            data={performanceData}
          >
            <AreaChart data={performanceData}>
              <defs>
                <linearGradient id="overviewCpu" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                </linearGradient>

                <linearGradient id="overviewMemory" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#a78bfa" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#a78bfa" stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid stroke="#263449" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 11 }} minTickGap={25} />
              <YAxis stroke="#64748b" tick={{ fontSize: 11 }} domain={[0, 100]} unit="%" />
              <Tooltip
                contentStyle={{
                  background: "#0b1425",
                  border: "1px solid #334155",
                  borderRadius: 8,
                  color: "#e2e8f0",
                }}
                formatter={(value) => [`${Number(value).toFixed(1)}%`]}
              />

              <Area
                type="monotone"
                dataKey="cpu"
                name="CPU"
                stroke="#22d3ee"
                strokeWidth={2}
                fill="url(#overviewCpu)"
              />

              <Area
                type="monotone"
                dataKey="memory"
                name="Memory"
                stroke="#a78bfa"
                strokeWidth={2}
                fill="url(#overviewMemory)"
              />
            </AreaChart>
          </ChartPanel>

          <ChartPanel
            title="Network throughput"
            subtitle="Incoming and outgoing traffic (bytes/sec)"
            data={networkData}
          >
            <AreaChart data={networkData}>
              <CartesianGrid stroke="#263449" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 11 }} minTickGap={25} />
              <YAxis stroke="#64748b" tick={{ fontSize: 11 }} tickFormatter={(value) => formatBytes(value)} />
              <Tooltip
                contentStyle={{
                  background: "#0b1425",
                  border: "1px solid #334155",
                  borderRadius: 8,
                  color: "#e2e8f0",
                }}
                formatter={(value) => [formatBytes(value, true)]}
              />

              <Area
                type="monotone"
                dataKey="receive"
                name="Incoming"
                stroke="#34d399"
                fill="#34d399"
                fillOpacity={0.10}
                strokeWidth={2}
              />

              <Area
                type="monotone"
                dataKey="transmit"
                name="Outgoing"
                stroke="#fbbf24"
                fill="#fbbf24"
                fillOpacity={0.08}
                strokeWidth={2}
              />
            </AreaChart>
          </ChartPanel>
        </div>
      </section>

      {/* Container performance */}

      <section>
        <SectionHeader
          title="Container performance"
          subtitle="Resource consumption across active Docker containers"
          action={
            <span className="rounded-lg border border-slate-700 bg-slate-800/50 px-3 py-1.5 text-xs text-slate-400">
              {containers.length} running
            </span>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-[#111c30] p-4">
            <div className="flex items-center gap-2 text-slate-400">
              <FiBox />
              <span className="text-sm">Running containers</span>
            </div>
            <p className="mt-3 text-2xl font-semibold text-white">
              {containers.length}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111c30] p-4">
            <div className="flex items-center gap-2 text-slate-400">
              <FiCpu />
              <span className="text-sm">Average CPU</span>
            </div>
            <p className="mt-3 text-2xl font-semibold text-cyan-400">
              {averageCpu.toFixed(1)}%
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111c30] p-4">
            <div className="flex items-center gap-2 text-slate-400">
              <FiDatabase />
              <span className="text-sm">Average memory</span>
            </div>
            <p className="mt-3 text-2xl font-semibold text-violet-400">
              {averageMemory.toFixed(1)}%
            </p>
          </div>
        </div>

        {highUsageCount > 0 && (
          <div className="mt-4 flex items-center gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-300">
            <FiAlertTriangle />
            {highUsageCount} running container(s) have CPU or memory utilization at or above 80%.
          </div>
        )}

        {containerError && (
          <p className="mt-4 text-sm text-amber-300">{containerError}</p>
        )}

        <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-[#111c30]">
          <div className="border-b border-slate-800 px-5 py-4">
            <h3 className="text-sm font-semibold text-white">
              Highest resource consumers
            </h3>
          </div>

          {topContainers.length > 0 ? (
            <div className="divide-y divide-slate-800">
              {topContainers.map((container) => (
                <div
                  key={container.id}
                  className="grid grid-cols-1 gap-4 px-5 py-4 sm:grid-cols-[minmax(140px,1fr)_1fr_1fr] sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="rounded-lg bg-slate-800 p-2 text-cyan-400">
                      <FiServer />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {container.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {container.id}
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex justify-between text-xs">
                      <span className="text-slate-400">CPU</span>
                      <span className="text-cyan-400">
                        {container.cpu.toFixed(1)}%
                      </span>
                    </div>
                    <UsageBar
                      value={container.cpu}
                      color={container.cpu >= 80 ? "bg-amber-400" : "bg-cyan-400"}
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex justify-between text-xs">
                      <span className="text-slate-400">Memory</span>
                      <span className="text-violet-400">
                        {container.memory.toFixed(1)}%
                      </span>
                    </div>
                    <UsageBar
                      value={container.memory}
                      color={container.memory >= 80 ? "bg-amber-400" : "bg-violet-400"}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              No running container statistics available.
            </div>
          )}
        </div>

        <p className="mt-2 text-right text-xs text-slate-500">
          Showing up to five containers, ordered by highest resource utilization
        </p>
      </section>

      {/* Monitoring services */}

      <section>
        <SectionHeader
          title="Monitoring services"
          subtitle="Prometheus scrape target availability"
        />

        <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#111c30]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
            <div className="flex items-center gap-2">
              <FiActivity className="text-cyan-400" />
              <span className="text-sm font-medium text-white">
                Monitoring targets
              </span>
            </div>

            <span className="text-xs text-slate-400">
              {healthyTargets} of {totalTargets} operational
            </span>
          </div>

          {targets.length > 0 ? (
            <div className="divide-y divide-slate-800">
              {targets.map((target, index) => (
                <div
                  key={`${target.job}-${target.instance}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="text-sm font-medium text-white">
                      {target.job}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {target.instance}
                    </p>
                  </div>

                  <StatusIndicator healthy={target.health === "up"} />
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              No monitoring targets available.
            </div>
          )}
        </div>
      </section>

      {/* Network summary */}

      <section className="rounded-xl border border-slate-800 bg-[#111c30] p-5">
        <SectionHeader
          title="Network activity"
          subtitle="Current host network throughput"
        />

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="flex items-center gap-4">
            <div className="rounded-lg bg-emerald-500/10 p-3 text-emerald-400">
              <FiArrowDown size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500">Incoming traffic</p>
              <p className="mt-1 text-xl font-semibold text-white">
                {formatBytes(metrics?.network_receive_bytes_per_second, true)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="rounded-lg bg-amber-500/10 p-3 text-amber-400">
              <FiArrowUp size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500">Outgoing traffic</p>
              <p className="mt-1 text-xl font-semibold text-white">
                {formatBytes(metrics?.network_transmit_bytes_per_second, true)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="flex flex-col justify-between gap-2 border-t border-slate-800 pt-5 text-xs text-slate-500 sm:flex-row">
        <span>NEXUS · Container & Network Infrastructure Monitoring</span>
        <span className="flex items-center gap-1.5">
          <FiTrendingUp />
          Automatic refresh every 15 seconds
        </span>
      </footer>
    </div>
  );
}
