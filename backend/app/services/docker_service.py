
import docker


class DockerService:

    def __init__(self):
        self.client = docker.from_env()

    # ==========================================
    # GET ALL CONTAINERS
    # ==========================================

    def get_containers(self):
        containers = self.client.containers.list(all=True)

        results = []

        for container in containers:
            container.reload()

            state = container.attrs.get("State", {})
            health_info = state.get("Health", {})

            health_status = health_info.get(
                "Status",
                "not_configured"
            )

            results.append({
                "id": container.short_id,
                "name": container.name,
                "image": container.image.tags,
                "status": container.status,
                "health": health_status,
                "restart_count": container.attrs.get(
                    "RestartCount", 0
                ),
                "started_at": state.get("StartedAt"),
                "created": container.attrs.get("Created")
            })

        return results

    # ==========================================
    # GET CONTAINER RESOURCE STATISTICS
    # ==========================================

    def get_container_stats(self, container_id):
        container = self.client.containers.get(container_id)
        container.reload()

        if container.status != "running":
            return {
                "error": "Container is not running",
                "status": container.status
            }

        stats = container.stats(stream=False)

        # CPU calculation
        cpu_stats = stats.get("cpu_stats", {})
        precpu_stats = stats.get("precpu_stats", {})

        cpu_usage = cpu_stats.get("cpu_usage", {})
        precpu_usage = precpu_stats.get("cpu_usage", {})

        cpu_delta = (
            cpu_usage.get("total_usage", 0)
            - precpu_usage.get("total_usage", 0)
        )

        system_delta = (
            cpu_stats.get("system_cpu_usage", 0)
            - precpu_stats.get("system_cpu_usage", 0)
        )

        online_cpus = (
            cpu_stats.get("online_cpus")
            or len(cpu_usage.get("percpu_usage") or [])
        )

        cpu_percent = 0.0

        if system_delta > 0 and cpu_delta >= 0:
            cpu_percent = (
                cpu_delta / system_delta
            ) * online_cpus * 100

        # Memory calculation
        memory_stats = stats.get("memory_stats", {})

        memory_usage = memory_stats.get("usage", 0)
        memory_limit = memory_stats.get("limit", 0)

        memory_percent = 0.0

        if memory_limit > 0:
            memory_percent = (
                memory_usage / memory_limit
            ) * 100

        # Network calculation
        networks = stats.get("networks", {})

        network_rx = sum(
            interface.get("rx_bytes", 0)
            for interface in networks.values()
        )

        network_tx = sum(
            interface.get("tx_bytes", 0)
            for interface in networks.values()
        )

        return {
            "id": container.short_id,
            "name": container.name,
            "status": container.status,
            "cpu_usage_percent": round(cpu_percent, 2),
            "memory_usage_bytes": memory_usage,
            "memory_limit_bytes": memory_limit,
            "memory_usage_percent": round(memory_percent, 2),
            "network_receive_bytes": network_rx,
            "network_transmit_bytes": network_tx
        }

    # ==========================================
    # START CONTAINER
    # ==========================================

    def start_container(self, container_id):
        container = self.client.containers.get(container_id)
        container.start()

        return container.name

    # ==========================================
    # STOP CONTAINER
    # ==========================================

    def stop_container(self, container_id):
        container = self.client.containers.get(container_id)
        container.stop()

        return container.name

    # ==========================================
    # RESTART CONTAINER
    # ==========================================

    def restart_container(self, container_id):
        container = self.client.containers.get(container_id)
        container.restart()

        return container.name


# ==========================================
# DOCKER SERVICE INSTANCE
# ==========================================

docker_service = DockerService()
