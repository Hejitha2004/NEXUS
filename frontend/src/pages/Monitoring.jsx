
import { useCallback, useEffect, useState } from "react";
import {
  FiActivity,
  FiRefreshCw,
  FiCheckCircle,
  FiAlertCircle,
  FiExternalLink,
  FiServer,
  FiClock,
  FiShield,
} from "react-icons/fi";

import {
  getMonitoringTargets,
  getMetricsOverview,
} from "../services/api";

function ServiceCard({ title, description, url, icon: Icon }) {
  return (
    <div className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-800 bg-[#111c30] p-5">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-cyan-500/10 p-3 text-cyan-400">
          <Icon size={22} />
        </div>
        <div>
          <h3 className="font-semibold text-white">{title}</h3>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
      </div>

      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-cyan-400 transition hover:bg-slate-800"
      >
        Open Dashboard <FiExternalLink />
      </a>
    </div>
  );
}

export default function Monitoring() {
  const [targets, setTargets] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMonitoring = useCallback(async () => {
    try {
      const [targetsResponse, metricsResponse] = await Promise.all([
        getMonitoringTargets(),
        getMetricsOverview(),
      ]);

      setTargets(targetsResponse.data.targets || []);
      setMetrics(metricsResponse.data);
      setError("");
    } catch (err) {
      console.error("Monitoring data error:", err);
      setError("Unable to retrieve monitoring information. Check the NEXUS backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMonitoring();

    const interval = setInterval(loadMonitoring, 15000);
    return () => clearInterval(interval);
  }, [loadMonitoring]);

  const healthy = targets.filter(
    (target) => target.health === "up"
  ).length;

  const unhealthy = targets.length - healthy;

  if (loading && !metrics) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-3 text-slate-400">
        <FiRefreshCw className="animate-spin text-cyan-400" />
        Loading monitoring services...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-white">
            Monitoring & Service Health
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Monitor Prometheus targets and access infrastructure monitoring tools
          </p>
        </div>

        <button
          onClick={loadMonitoring}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-800"
        >
          <FiRefreshCw size={15} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-300">
          {error}
        </div>
      )}

      {/* Overall Status */}
      <section className="rounded-2xl border border-slate-800 bg-[#111c30] p-6">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-emerald-500/10 p-4 text-emerald-400">
              <FiShield size={28} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">
                Monitoring System Status
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Prometheus monitoring target availability
              </p>
            </div>
          </div>

          <span
            className={`w-fit rounded-full px-4 py-2 text-sm font-medium ${
              targets.length > 0 && unhealthy === 0
                ? "bg-emerald-500/10 text-emerald-400"
                : "bg-amber-500/10 text-amber-400"
            }`}
          >
            {targets.length > 0 && unhealthy === 0
              ? "All Targets Healthy"
              : "Attention Required"}
          </span>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-900/70 p-5">
            <p className="text-xs text-slate-500">Total Targets</p>
            <p className="mt-2 text-3xl font-bold text-white">
              {targets.length}
            </p>
          </div>

          <div className="rounded-xl bg-slate-900/70 p-5">
            <p className="text-xs text-slate-500">Healthy</p>
            <p className="mt-2 text-3xl font-bold text-emerald-400">
              {healthy}
            </p>
          </div>

          <div className="rounded-xl bg-slate-900/70 p-5">
            <p className="text-xs text-slate-500">Unhealthy</p>
            <p className="mt-2 text-3xl font-bold text-red-400">
              {unhealthy}
            </p>
          </div>
        </div>
      </section>

      {/* Prometheus Targets */}
      <section className="rounded-2xl border border-slate-800 bg-[#111c30] p-5">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-white">
              Prometheus Monitoring Targets
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Live target health reported by Prometheus
            </p>
          </div>

          <FiActivity className="text-cyan-400" size={21} />
        </div>

        {targets.length > 0 ? (
          <div className="divide-y divide-slate-800">
            {targets.map((target, index) => {
              const isHealthy = target.health === "up";

              return (
                <div
                  key={`${target.job}-${target.instance}-${index}`}
                  className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-slate-800 p-3 text-slate-400">
                      <FiServer size={20} />
                    </div>

                    <div>
                      <p className="font-medium text-white">{target.job}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {target.instance}
                      </p>
                      {target.last_scrape && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                          <FiClock size={11} />
                          {new Date(target.last_scrape).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>

                  <span
                    className={`flex w-fit items-center gap-2 rounded-full px-3 py-2 text-xs font-medium ${
                      isHealthy
                        ? "bg-emerald-500/10 text-emerald-400"
                        : "bg-red-500/10 text-red-400"
                    }`}
                  >
                    {isHealthy ? (
                      <FiCheckCircle />
                    ) : (
                      <FiAlertCircle />
                    )}
                    {isHealthy ? "UP" : "DOWN"}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-slate-500">
            No Prometheus targets available.
          </p>
        )}
      </section>

      {/* Monitoring Tools */}
      <section>
        <div className="mb-5">
          <h3 className="font-semibold text-white">
            Monitoring Tools
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Open your dedicated monitoring interfaces
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <ServiceCard
            title="Prometheus"
            description="Metrics collection, PromQL queries and target health"
            url="http://localhost:9090"
            icon={FiActivity}
          />

          <ServiceCard
            title="Grafana"
            description="Monitoring dashboards and infrastructure visualization"
            url="http://localhost:3000"
            icon={FiServer}
          />
        </div>
      </section>

      {/* Current Host Metrics */}
      <section className="rounded-2xl border border-slate-800 bg-[#111c30] p-5">
        <h3 className="font-semibold text-white">
          Current Host Metrics
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Latest values received from the NEXUS metrics API
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              label: "CPU Usage",
              value: metrics?.cpu_usage_percent,
            },
            {
              label: "Memory Usage",
              value: metrics?.memory_usage_percent,
            },
            {
              label: "Disk Usage",
              value: metrics?.disk_usage_percent,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl bg-slate-900/70 p-4"
            >
              <p className="text-xs text-slate-500">{item.label}</p>
              <p className="mt-3 text-2xl font-bold text-white">
                {Number(item.value ?? 0).toFixed(2)}%
              </p>
            </div>
          ))}
        </div>
      </section>

      <p className="text-center text-xs text-slate-600">
        Monitoring data automatically refreshes every 15 seconds.
      </p>
    </div>
  );
}
