
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  FiActivity,
  FiAlertTriangle,
  FiArrowDown,
  FiArrowUp,
  FiCheckCircle,
  FiClock,
  FiRefreshCw,
  FiWifi,
  FiShield,
  FiAlertCircle,
} from "react-icons/fi";

import {
  getMetricsOverview,
  getMetricsHistory,
  getNetworkInterfaces,
  getInterfaceHistory,
  getNetworkAlerts,
} from "../services/api";

const REFRESH_INTERVAL = 15000;

function formatRate(value) {
  const number = Number(value) || 0;

  if (number >= 1024 * 1024) {
    return `${(number / (1024 * 1024)).toFixed(2)} MB/s`;
  }

  if (number >= 1024) {
    return `${(number / 1024).toFixed(2)} KB/s`;
  }

  return `${number.toFixed(2)} B/s`;
}

function formatBytes(value) {
  const number = Number(value) || 0;

  if (number >= 1024 ** 3) {
    return `${(number / 1024 ** 3).toFixed(2)} GB`;
  }

  if (number >= 1024 ** 2) {
    return `${(number / 1024 ** 2).toFixed(2)} MB`;
  }

  if (number >= 1024) {
    return `${(number / 1024).toFixed(2)} KB`;
  }

  return `${number.toFixed(0)} B`;
}

function formatPackets(value) {
  return `${(Number(value) || 0).toFixed(2)} packets/s`;
}

function formatTime(timestamp) {
  return new Date(timestamp * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function normalizePoints(points = []) {
  return points.map((point) => ({
    timestamp: point.timestamp,
    time: formatTime(point.timestamp),
    value: Number(point.value) || 0,
  }));
}

function mergeInterfaceHistory(receive = [], transmit = []) {
  const points = new Map();

  receive.forEach((point) => {
    points.set(point.timestamp, {
      timestamp: point.timestamp,
      time: formatTime(point.timestamp),
      receive: Number(point.value) || 0,
      transmit: 0,
    });
  });

  transmit.forEach((point) => {
    const existing = points.get(point.timestamp) || {
      timestamp: point.timestamp,
      time: formatTime(point.timestamp),
      receive: 0,
      transmit: 0,
    };

    existing.transmit = Number(point.value) || 0;
    points.set(point.timestamp, existing);
  });

  return Array.from(points.values()).sort(
    (a, b) => a.timestamp - b.timestamp
  );
}

function StatusBadge({ status }) {
  const styles = {
    up: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    down: "bg-red-500/10 text-red-400 border-red-500/20",
    unknown: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  };

  const labels = {
    up: "Online",
    down: "Offline",
    unknown: "Unknown",
  };

  const currentStatus = status || "unknown";

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
        styles[currentStatus] || styles.unknown
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          currentStatus === "up"
            ? "bg-emerald-400"
            : currentStatus === "down"
              ? "bg-red-400"
              : "bg-amber-400"
        }`}
      />
      {labels[currentStatus] || "Unknown"}
    </span>
  );
}

function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = "text-cyan-400",
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg shadow-black/10">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <div className={`rounded-xl bg-slate-800 p-3 ${iconColor}`}>
          <Icon size={20} />
        </div>
      </div>

      <h3 className="mt-5 text-2xl font-bold tracking-tight text-white">
        {value}
      </h3>

      <p className="mt-2 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function InterfaceCard({ item }) {
  const totalErrors =
    (Number(item.receive_errors_per_second) || 0) +
    (Number(item.transmit_errors_per_second) || 0);

  const totalDrops =
    (Number(item.receive_drops_per_second) || 0) +
    (Number(item.transmit_drops_per_second) || 0);

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-slate-800 p-3 text-cyan-400">
            <FiWifi size={21} />
          </div>

          <div>
            <h3 className="font-semibold text-white">{item.name}</h3>
            <p className="mt-1 text-xs text-slate-500">
              Network interface
            </p>
          </div>
        </div>

        <StatusBadge status={item.status} />
      </div>

      {item.status === "unknown" && (
        <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-300">
          Interface status is unavailable from the monitoring metric.
          Traffic measurements may still be available.
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-800/70 p-4">
          <div className="flex items-center gap-2 text-emerald-400">
            <FiArrowDown size={16} />
            <span className="text-xs">Incoming traffic</span>
          </div>

          <p className="mt-3 text-lg font-bold text-white">
            {formatRate(item.receive_bytes_per_second)}
          </p>
        </div>

        <div className="rounded-xl bg-slate-800/70 p-4">
          <div className="flex items-center gap-2 text-cyan-400">
            <FiArrowUp size={16} />
            <span className="text-xs">Outgoing traffic</span>
          </div>

          <p className="mt-3 text-lg font-bold text-white">
            {formatRate(item.transmit_bytes_per_second)}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-800 pt-4">
        <div>
          <p className="text-xs text-slate-500">Total received</p>
          <p className="mt-1 text-sm font-semibold text-slate-200">
            {formatBytes(item.received_bytes_total)}
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">Total transmitted</p>
          <p className="mt-1 text-sm font-semibold text-slate-200">
            {formatBytes(item.transmitted_bytes_total)}
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">Receive packets</p>
          <p className="mt-1 text-sm font-semibold text-slate-200">
            {formatPackets(item.receive_packets_per_second)}
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">Transmit packets</p>
          <p className="mt-1 text-sm font-semibold text-slate-200">
            {formatPackets(item.transmit_packets_per_second)}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-800 pt-4 text-xs">
        <span
          className={
            totalErrors > 0 ? "text-red-400" : "text-slate-400"
          }
        >
          Errors: {totalErrors.toFixed(2)}/s
        </span>

        <span
          className={
            totalDrops > 0 ? "text-amber-400" : "text-slate-400"
          }
        >
          Drops: {totalDrops.toFixed(2)}/s
        </span>
      </div>
    </div>
  );
}

function HistoryChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500">
        No historical traffic data available.
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="interfaceReceive" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#34d399" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
            </linearGradient>

            <linearGradient id="interfaceTransmit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid stroke="#263449" strokeDasharray="3 3" vertical={false} />

          <XAxis
            dataKey="time"
            stroke="#64748b"
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            minTickGap={35}
          />

          <YAxis
            stroke="#64748b"
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            tickFormatter={formatRate}
            width={85}
          />

          <Tooltip
            contentStyle={{
              backgroundColor: "#0f172a",
              border: "1px solid #334155",
              borderRadius: "12px",
              color: "#e2e8f0",
            }}
            formatter={(value, name) => [
              formatRate(value),
              name === "receive" ? "Incoming" : "Outgoing",
            ]}
          />

          <Legend
            formatter={(value) =>
              value === "receive" ? "Incoming traffic" : "Outgoing traffic"
            }
          />

          <Area
            type="monotone"
            dataKey="receive"
            name="receive"
            stroke="#34d399"
            strokeWidth={2}
            fill="url(#interfaceReceive)"
            connectNulls
          />

          <Area
            type="monotone"
            dataKey="transmit"
            name="transmit"
            stroke="#22d3ee"
            strokeWidth={2}
            fill="url(#interfaceTransmit)"
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function AlertCard({ alert }) {
  const critical = alert.severity === "critical";

  const styles = critical
    ? "border-red-500/20 bg-red-500/5"
    : "border-amber-500/20 bg-amber-500/5";

  const textColor = critical ? "text-red-400" : "text-amber-400";

  return (
    <div className={`rounded-xl border p-4 ${styles}`}>
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 ${textColor}`}>
          {critical ? (
            <FiAlertCircle size={20} />
          ) : (
            <FiAlertTriangle size={20} />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-xs font-bold uppercase ${textColor}`}>
              {alert.severity}
            </span>

            <span className="rounded-md bg-slate-800 px-2 py-1 text-xs text-slate-300">
              {alert.interface}
            </span>
          </div>

          <p className="mt-2 text-sm text-slate-200">
            {alert.message}
          </p>

          {alert.value !== undefined && (
            <p className="mt-2 text-xs text-slate-500">
              Measured value: {formatRate(alert.value)}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function NetworkAlerts({ data }) {
  const alerts = data?.alerts || [];

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FiShield className="text-cyan-400" size={20} />
            <h2 className="text-lg font-semibold text-white">
              Network Security & Alerts
            </h2>
          </div>

          <p className="mt-1 text-xs text-slate-500">
            Live network condition and threshold monitoring
          </p>
        </div>

        <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-300">
          {data?.total_alerts || 0} active alerts
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4">
          <p className="text-xs text-slate-400">Critical alerts</p>
          <p className="mt-2 text-2xl font-bold text-red-400">
            {data?.critical || 0}
          </p>
        </div>

        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
          <p className="text-xs text-slate-400">Warnings</p>
          <p className="mt-2 text-2xl font-bold text-amber-400">
            {data?.warnings || 0}
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {alerts.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5">
            <FiCheckCircle className="text-emerald-400" size={22} />
            <div>
              <p className="text-sm font-semibold text-emerald-400">
                No active network alerts
              </p>
              <p className="mt-1 text-xs text-slate-400">
                No monitored network thresholds are currently triggered.
              </p>
            </div>
          </div>
        ) : (
          alerts.map((alert, index) => (
            <AlertCard
              key={`${alert.type}-${alert.interface}-${index}`}
              alert={alert}
            />
          ))
        )}
      </div>

      {data?.timestamp && (
        <p className="mt-4 text-right text-xs text-slate-500">
          Alert check: {new Date(data.timestamp).toLocaleTimeString()}
        </p>
      )}
    </section>
  );
}

export default function Network() {
  const [overview, setOverview] = useState(null);
  const [history, setHistory] = useState({});
  const [interfaces, setInterfaces] = useState([]);
  const [interfaceHistory, setInterfaceHistory] = useState([]);
  const [alerts, setAlerts] = useState(null);
  const [hours, setHours] = useState(1);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [alertError, setAlertError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadData = useCallback(async (showLoading = false) => {
    if (showLoading) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    try {
      const [
        overviewResponse,
        historyResponse,
        interfaceResponse,
        interfaceHistoryResponse,
      ] = await Promise.all([
        getMetricsOverview(),
        getMetricsHistory(hours),
        getNetworkInterfaces(),
        getInterfaceHistory(hours),
      ]);

      setOverview(overviewResponse.data);
      setHistory(historyResponse.data || {});
      setInterfaces(interfaceResponse.data.interfaces || []);
      setInterfaceHistory(
        interfaceHistoryResponse.data.interfaces || []
      );

      setError("");
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Network dashboard error:", err);

      setError(
        err.response?.data?.detail ||
          "Unable to retrieve network monitoring data. Check the backend and Prometheus services."
      );
    }

    try {
      const alertResponse = await getNetworkAlerts();
      setAlerts(alertResponse.data);
      setAlertError("");
    } catch (err) {
      console.error("Network alert error:", err);

      setAlertError(
        err.response?.data?.detail ||
          "Unable to retrieve network alerts."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [hours]);

  useEffect(() => {
    loadData(true);

    const interval = setInterval(() => {
      loadData(false);
    }, REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, [loadData]);

  const networkHistory = useMemo(() => {
    return {
      receive: normalizePoints(history.network_rx || []),
      transmit: normalizePoints(history.network_tx || []),
    };
  }, [history]);

  const interfaceCharts = useMemo(() => {
    return interfaceHistory.map((item) => ({
      ...item,
      chartData: mergeInterfaceHistory(
        item.receive || [],
        item.transmit || []
      ),
    }));
  }, [interfaceHistory]);

  const totalTraffic =
    (Number(overview?.network_receive_bytes_per_second) || 0) +
    (Number(overview?.network_transmit_bytes_per_second) || 0);

  const activeInterfaces = interfaces.filter(
    (item) => item.status === "up"
  ).length;

  const inactiveInterfaces = interfaces.filter(
    (item) => item.status === "down"
  ).length;

  const unknownInterfaces = interfaces.filter(
    (item) => item.status === "unknown"
  ).length;

  const totalErrors = interfaces.reduce(
    (sum, item) =>
      sum +
      (Number(item.receive_errors_per_second) || 0) +
      (Number(item.transmit_errors_per_second) || 0),
    0
  );

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <FiRefreshCw className="mx-auto animate-spin text-3xl text-cyan-400" />
          <p className="mt-4 text-sm text-slate-400">
            Loading network infrastructure...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-cyan-400">
            <FiActivity size={18} />
            <span className="text-xs font-semibold uppercase tracking-[0.2em]">
              Infrastructure monitoring
            </span>
          </div>

          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">
            Network Analytics
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Monitor network traffic, interfaces, alerts and historical performance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {lastUpdated && (
            <span className="flex items-center gap-2 text-xs text-slate-500">
              <FiClock size={14} />
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}

          <button
            onClick={() => loadData(false)}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            <FiRefreshCw
              className={refreshing ? "animate-spin" : ""}
              size={15}
            />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
          <FiAlertTriangle className="mt-0.5 shrink-0" size={18} />
          <div>
            <p className="font-semibold">Network monitoring warning</p>
            <p className="mt-1 text-xs leading-relaxed">{error}</p>
          </div>
        </div>
      )}

      {alertError && (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-300">
          Alert monitoring unavailable: {alertError}
        </div>
      )}

      <NetworkAlerts data={alerts} />

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-white">
            Live Network Traffic
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Current host network throughput
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <SummaryCard
            title="Incoming Traffic"
            value={formatRate(overview?.network_receive_bytes_per_second)}
            subtitle="Host receive throughput"
            icon={FiArrowDown}
            iconColor="text-emerald-400"
          />

          <SummaryCard
            title="Outgoing Traffic"
            value={formatRate(overview?.network_transmit_bytes_per_second)}
            subtitle="Host transmit throughput"
            icon={FiArrowUp}
            iconColor="text-cyan-400"
          />

          <SummaryCard
            title="Combined Traffic"
            value={formatRate(totalTraffic)}
            subtitle="Incoming + outgoing"
            icon={FiActivity}
            iconColor="text-violet-400"
          />
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-white">
            Interface Overview
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Current state of detected network interfaces
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <SummaryCard
            title="Total Interfaces"
            value={interfaces.length}
            subtitle="Detected interfaces"
            icon={FiWifi}
          />

          <SummaryCard
            title="Online"
            value={activeInterfaces}
            subtitle="Interfaces reporting up"
            icon={FiCheckCircle}
            iconColor="text-emerald-400"
          />

          <SummaryCard
            title="Offline"
            value={inactiveInterfaces}
            subtitle="Interfaces reporting down"
            icon={FiAlertTriangle}
            iconColor="text-red-400"
          />

          <SummaryCard
            title="Unknown"
            value={unknownInterfaces}
            subtitle="Status not reported"
            icon={FiActivity}
            iconColor="text-amber-400"
          />
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-white">
            Network Interfaces
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Individual interface traffic and performance statistics
          </p>
        </div>

        {interfaces.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center text-sm text-slate-500">
            No network interfaces found.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {interfaces.map((item) => (
              <InterfaceCard key={item.name} item={item} />
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-white">
            Host Network Traffic History
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Overall incoming and outgoing network traffic
          </p>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={networkHistory.receive.map((point, index) => ({
                ...point,
                receive: point.value,
                transmit:
                  networkHistory.transmit[index]?.value ?? 0,
              }))}
            >
              <defs>
                <linearGradient id="hostReceive" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#34d399" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
                </linearGradient>

                <linearGradient id="hostTransmit" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid stroke="#263449" strokeDasharray="3 3" vertical={false} />

              <XAxis
                dataKey="time"
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                minTickGap={35}
              />

              <YAxis
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickFormatter={formatRate}
                width={85}
              />

              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: "12px",
                }}
                formatter={(value, name) => [
                  formatRate(value),
                  name === "receive" ? "Incoming" : "Outgoing",
                ]}
              />

              <Legend />

              <Area
                type="monotone"
                dataKey="receive"
                name="Incoming"
                stroke="#34d399"
                fill="url(#hostReceive)"
                strokeWidth={2}
              />

              <Area
                type="monotone"
                dataKey="transmit"
                name="Outgoing"
                stroke="#22d3ee"
                fill="url(#hostTransmit)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section>
        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Individual Interface History
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Compare incoming and outgoing traffic for each interface
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 p-1">
            {[1, 6, 24].map((value) => (
              <button
                key={value}
                onClick={() => setHours(value)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  hours === value
                    ? "bg-cyan-500 text-slate-950"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {value}H
              </button>
            ))}
          </div>
        </div>

        {interfaceCharts.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center text-sm text-slate-500">
            No individual interface history is available yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5">
            {interfaceCharts.map((item) => (
              <div
                key={item.interface}
                className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6"
              >
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">
                      {item.interface}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Receive and transmit throughput
                    </p>
                  </div>

                  <span className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-slate-400">
                    Last {hours} hour{hours > 1 ? "s" : ""}
                  </span>
                </div>

                <HistoryChart data={item.chartData} />

                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-800 pt-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">Latest incoming</p>
                    <p className="mt-1 font-semibold text-emerald-400">
                      {formatRate(item.receive?.[item.receive.length - 1]?.value)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Latest outgoing</p>
                    <p className="mt-1 font-semibold text-cyan-400">
                      {formatRate(item.transmit?.[item.transmit.length - 1]?.value)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-white">
          Network Health Summary
        </h2>

        <p className="mt-1 text-xs text-slate-500">
          Interface status and error monitoring
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-800/70 p-4">
            <p className="text-xs text-slate-500">Online interfaces</p>
            <p className="mt-2 text-xl font-bold text-emerald-400">
              {activeInterfaces}
            </p>
          </div>

          <div className="rounded-xl bg-slate-800/70 p-4">
            <p className="text-xs text-slate-500">Unknown interfaces</p>
            <p className="mt-2 text-xl font-bold text-amber-400">
              {unknownInterfaces}
            </p>
          </div>

          <div className="rounded-xl bg-slate-800/70 p-4">
            <p className="text-xs text-slate-500">Error rate</p>
            <p
              className={`mt-2 text-xl font-bold ${
                totalErrors > 0 ? "text-red-400" : "text-emerald-400"
              }`}
            >
              {totalErrors.toFixed(2)}/s
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-start gap-3 rounded-xl border border-slate-700 bg-slate-800/40 p-4">
          <FiActivity className="mt-0.5 shrink-0 text-cyan-400" size={18} />
          <p className="text-xs leading-relaxed text-slate-400">
            Network statistics are collected through Prometheus Node Exporter.
            Interface status is displayed as Unknown when the status metric
            is unavailable; this does not automatically mean the interface
            is offline.
          </p>
        </div>
      </section>
    </div>
  );
}
