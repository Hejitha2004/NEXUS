

import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8000/api/v1",
  timeout: 60000,
});
export const getContainerStats = (id) =>
  api.get(`/docker/containers/${id}/stats`);
export const getContainerHistory = (id, hours = 1) =>
  api.get(`/docker/containers/${id}/history?hours=${hours}`);
export const getMetricsOverview = () =>
  api.get("/metrics/overview");
export const getNetworkInterfaces = () =>
  api.get("/metrics/network/interfaces");
export const getInterfaceHistory = (hours = 1) =>
  api.get(`/metrics/network/interfaces/history?hours=${hours}`);

export const getNetworkAlerts = () =>
  api.get("/metrics/network/alerts");
export const getMonitoringTargets = () =>
  api.get("/metrics/targets");

export const getDockerContainers = () =>
  api.get("/docker/containers");

export const getMetricsHistory = (hours = 1) =>
  api.get(`/metrics/history?hours=${hours}`);

export const startContainer = (id) =>
  api.post(`/docker/containers/${id}/start`);

export const stopContainer = (id) =>
  api.post(`/docker/containers/${id}/stop`);

export const restartContainer = (id) =>
  api.post(`/docker/containers/${id}/restart`);

export const getContainerAlerts = () =>
  api.get("/docker/alerts");

export default api;
