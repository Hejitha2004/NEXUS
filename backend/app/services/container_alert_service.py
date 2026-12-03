
from datetime import datetime, timezone

from app.services.docker_service import docker_service


class ContainerAlertService:

    CPU_THRESHOLD = 80
    MEMORY_THRESHOLD = 80
    RESTART_THRESHOLD = 3

    def get_container_alerts(self):
        containers = docker_service.get_containers()

        alerts = []

        for container in containers:
            name = container.get("name", "Unknown")
            container_id = container.get("id")
            status = container.get("status", "unknown")
            health = container.get("health", "not_configured")
            restart_count = container.get("restart_count", 0)

            if status != "running":
                alerts.append({
                    "type": "container_stopped",
                    "severity": "critical",
                    "container": name,
                    "container_id": container_id,
                    "message": f"Container {name} is not running."
                })

                continue

            if health == "unhealthy":
                alerts.append({
                    "type": "container_unhealthy",
                    "severity": "critical",
                    "container": name,
                    "container_id": container_id,
                    "message": f"Container {name} is unhealthy."
                })

            if restart_count >= self.RESTART_THRESHOLD:
                alerts.append({
                    "type": "container_restarts",
                    "severity": "warning",
                    "container": name,
                    "container_id": container_id,
                    "value": restart_count,
                    "message": (
                        f"Container {name} has restarted "
                        f"{restart_count} times."
                    )
                })

            try:
                stats = docker_service.get_container_stats(container_id)

                cpu = stats.get("cpu_usage_percent", 0)
                memory = stats.get("memory_usage_percent", 0)

                if cpu >= self.CPU_THRESHOLD:
                    alerts.append({
                        "type": "high_cpu",
                        "severity": "warning",
                        "container": name,
                        "container_id": container_id,
                        "value": cpu,
                        "message": (
                            f"Container {name} has high CPU usage."
                        )
                    })

                if memory >= self.MEMORY_THRESHOLD:
                    alerts.append({
                        "type": "high_memory",
                        "severity": "warning",
                        "container": name,
                        "container_id": container_id,
                        "value": memory,
                        "message": (
                            f"Container {name} has high memory usage."
                        )
                    })

            except Exception as error:
                alerts.append({
                    "type": "stats_unavailable",
                    "severity": "warning",
                    "container": name,
                    "container_id": container_id,
                    "message": (
                        f"Unable to retrieve statistics for "
                        f"{name}: {str(error)}"
                    )
                })

        critical_count = sum(
            1 for alert in alerts
            if alert["severity"] == "critical"
        )

        warning_count = sum(
            1 for alert in alerts
            if alert["severity"] == "warning"
        )

        return {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "total_alerts": len(alerts),
            "critical": critical_count,
            "warnings": warning_count,
            "alerts": alerts
        }


container_alert_service = ContainerAlertService()
