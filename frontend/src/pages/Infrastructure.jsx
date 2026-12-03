
import { useCallback, useEffect, useState } from "react";
import {
  FiCpu,
  FiDatabase,
  FiHardDrive,
  FiServer,
  FiActivity,
  FiRefreshCw,
  FiCheckCircle,
  FiAlertCircle,
} from "react-icons/fi";

import {
  getMetricsOverview,
  getMonitoringTargets,
} from "../services/api";

function ResourceCard({ title, value, icon: Icon, description }) {
  const percentage = Math.min(Math.max(Number(value) || 0, 0), 100);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#111c30] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <div className="rounded-xl bg-cyan-500/10 p-3 text-cyan-400">
          <Icon size={21} />
        </div>
      </div>

      <div className="mt-5 flex items-baseline gap-2">
        <span className="text-3xl font-bold text-white">
          {Number(value ?? 0).toFixed(2)}
        </span>
        <span className="text-sm text-slate-500">%</span>
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all ${
            percentage >= 85
              ? "bg-red-400"
              : percentage >= 70
                ? "bg-amber-400"
                : "bg-cyan-400"
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      <p className="mt-3 text-xs text-slate-500">{description}</p>
    </div>
  );
}

export default function Infrastructure() {
  const [metrics, setMetrics] = useState(null);
  const [targets, setTargets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadInfrastructure = useCallback(async () => {
    try {
      const [metricsResponse, targetsResponse] = await Promise.all([
        getMetricsOverview(),
        getMonitoringTargets(),
      ]);

      setMetrics(metricsResponse.data);
      setTargets(targetsResponse.data.targets || []);
      setError("");
    } catch (err) {
      console.error("Infrastructure loading error:", err);
      setError("Unable to load infrastructure information. Check the backend and monitoring services.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInfrastructure();
    const interval = setInterval(loadInfrastructure, 15000);
    return () => clearInterval(interval);
  }, [loadInfrastructure]);

  const healthy = targets.filter((target) => target.health === "up").length;
  const unhealthy = targets.length - healthy;

  if (loading && !metrics) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-3 text-slate-400">
        <FiRefreshCw className="animate-spin text-cyan-400" />
        Loading infrastructure...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-white">
            Infrastructure Resources
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Host resource utilization and monitoring infrastructure health
          </p>
        </div>

        <button
          onClick={loadInfrastructure}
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

      <section>
        <div className="mb-5 flex items-center gap-2">
          <FiActivity className="text-cyan-400" />
          <h3 className="font-semibold text-white">Host Resource Utilization</h3>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <ResourceCard
            title="CPU Utilization"
            value={metrics?.cpu_usage_percent}
            icon={FiCpu}
            description="Processor utilization across the monitored host"
          />

          <ResourceCard
            title="Memory Utilization"
            value={metrics?.memory_usage_percent}
            icon={FiDatabase}
            description="Physical memory utilization"
          />

          <ResourceCard
            title="Disk Utilization"
            value={metrics?.disk_usage_percent}
            icon={FiHardDrive}
            description="Root filesystem storage utilization"
          />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-[#111c30] p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-cyan-500/10 p-3 text-cyan-400">
            <FiServer size={22} />
          </div>
          <div>
            <h3 className="font-semibold text-white">Monitoring Infrastructure</h3>
            <p className="mt-1 text-xs text-slate-500">
              Services registered with Prometheus
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-900/70 p-4">
            <p className="text-xs text-slate-500">Total Targets</p>
            <p className="mt-2 text-2xl font-bold text-white">{targets.length}</p>
          </div>

          <div className="rounded-xl bg-slate-900/70 p-4">
            <p className="text-xs text-slate-500">Healthy Targets</p>
            <p className="mt-2 text-2xl font-bold text-emerald-400">{healthy}</p>
          </div>

          <div className="rounded-xl bg-slate-900/70 p-4">
            <p className="text-xs text-slate-500">Unhealthy Targets</p>
            <p className="mt-2 text-2xl font-bold text-red-400">{unhealthy}</p>
          </div>
        </div>

        <div className="mt-6">
          <h4 className="mb-3 text-sm font-medium text-white">Service Health</h4>

          {targets.length > 0 ? (
            <div className="divide-y divide-slate-800">
              {targets.map((target, index) => {
                const isHealthy = target.health === "up";

                return (
                  <div
                    key={`${target.job}-${target.instance}-${index}`}
                    className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-medium text-white">{target.job}</p>
                      <p className="mt-1 text-xs text-slate-500">{target.instance}</p>
                      {target.last_scrape && (
                        <p className="mt-1 text-xs text-slate-600">
                          Last scrape: {new Date(target.last_scrape).toLocaleString()}
                        </p>
                      )}
                    </div>

                    <span
                      className={`flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs ${
                        isHealthy
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-red-500/10 text-red-400"
                      }`}
                    >
                      {isHealthy ? <FiCheckCircle /> : <FiAlertCircle />}
                      {isHealthy ? "Operational" : "Unavailable"}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">
              No monitoring targets available.
            </p>
          )}
        </div>
      </section>

      <p className="text-center text-xs text-slate-600">
        Infrastructure metrics automatically refresh every 15 seconds.
      </p>
    </div>
  );
}
