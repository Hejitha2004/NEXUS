
import requests
from datetime import datetime, timedelta, timezone

PROMETHEUS_URL = "http://localhost:9090"

NETWORK_DEVICE_FILTER = 'device!~"lo|docker.*|veth.*|br-.*|virbr.*|vnet.*"'


class PrometheusService:

    def query_range(self, query, start, end, step="60s"):
        response = requests.get(
            f"{PROMETHEUS_URL}/api/v1/query_range",
            params={
                "query": query,
                "start": start,
                "end": end,
                "step": step
            },
            timeout=15
        )

        response.raise_for_status()

        results = response.json()["data"]["result"]

        if not results:
            return []

        return [
            {
                "timestamp": int(float(point[0])),
                "value": float(point[1])
            }
            for point in results[0]["values"]
        ]

    def query_vector(self, query):
        response = requests.get(
            f"{PROMETHEUS_URL}/api/v1/query",
            params={"query": query},
            timeout=10
        )

        response.raise_for_status()

        results = response.json()["data"]["result"]

        return [
            {
                "labels": result.get("metric", {}),
                "value": float(result["value"][1])
            }
            for result in results
        ]

    def query_metric(self, query):
        results = self.query_vector(query)

        if not results:
            return None

        return results[0]["value"]

    def get_history(self, hours=1):
        end = datetime.now(timezone.utc)
        start = end - timedelta(hours=hours)

        metrics = {
            "cpu": '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)',
            "memory": '(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100',
            "network_rx": f'sum(rate(node_network_receive_bytes_total{{{NETWORK_DEVICE_FILTER}}}[5m]))',
            "network_tx": f'sum(rate(node_network_transmit_bytes_total{{{NETWORK_DEVICE_FILTER}}}[5m]))'
        }

        return {
            name: self.query_range(
                query,
                start.timestamp(),
                end.timestamp()
            )
            for name, query in metrics.items()
        }

    def get_targets(self):
        response = requests.get(
            f"{PROMETHEUS_URL}/api/v1/targets",
            timeout=10
        )

        response.raise_for_status()

        data = response.json()
        targets = []

        for target in data["data"]["activeTargets"]:
            targets.append({
                "job": target["labels"].get("job"),
                "instance": target["labels"].get("instance"),
                "health": target["health"],
                "last_scrape": target["lastScrape"]
            })

        return {
            "total": len(targets),
            "targets": targets
        }



    def get_network_interfaces(self):
        """
        Retrieve individual host network interface statistics
        from Prometheus Node Exporter.
        """

        queries = {
            "status": f'node_network_up{{{NETWORK_DEVICE_FILTER}}}',
            "receive_rate": f'rate(node_network_receive_bytes_total{{{NETWORK_DEVICE_FILTER}}}[5m])',
            "transmit_rate": f'rate(node_network_transmit_bytes_total{{{NETWORK_DEVICE_FILTER}}}[5m])',
            "receive_packets": f'rate(node_network_receive_packets_total{{{NETWORK_DEVICE_FILTER}}}[5m])',
            "transmit_packets": f'rate(node_network_transmit_packets_total{{{NETWORK_DEVICE_FILTER}}}[5m])',
            "receive_errors": f'rate(node_network_receive_errs_total{{{NETWORK_DEVICE_FILTER}}}[5m])',
            "transmit_errors": f'rate(node_network_transmit_errs_total{{{NETWORK_DEVICE_FILTER}}}[5m])',
            "receive_drops": f'rate(node_network_receive_drop_total{{{NETWORK_DEVICE_FILTER}}}[5m])',
            "transmit_drops": f'rate(node_network_transmit_drop_total{{{NETWORK_DEVICE_FILTER}}}[5m])',
            "received_bytes_total": f'node_network_receive_bytes_total{{{NETWORK_DEVICE_FILTER}}}',
            "transmitted_bytes_total": f'node_network_transmit_bytes_total{{{NETWORK_DEVICE_FILTER}}}'
        }

        interfaces = {}

        for metric_name, query in queries.items():
            results = self.query_vector(query)

            for result in results:
                device = result["labels"].get("device")

                if not device:
                    continue

                if device not in interfaces:
                    interfaces[device] = {
                        "name": device,
                        "status": "unknown",
                        "is_up": None,
                        "receive_bytes_per_second": 0,
                        "transmit_bytes_per_second": 0,
                        "receive_packets_per_second": 0,
                        "transmit_packets_per_second": 0,
                        "receive_errors_per_second": 0,
                        "transmit_errors_per_second": 0,
                        "receive_drops_per_second": 0,
                        "transmit_drops_per_second": 0,
                        "received_bytes_total": 0,
                        "transmitted_bytes_total": 0
                    }

                field_mapping = {
                    "receive_rate": "receive_bytes_per_second",
                    "transmit_rate": "transmit_bytes_per_second",
                    "receive_packets": "receive_packets_per_second",
                    "transmit_packets": "transmit_packets_per_second",
                    "receive_errors": "receive_errors_per_second",
                    "transmit_errors": "transmit_errors_per_second",
                    "receive_drops": "receive_drops_per_second",
                    "transmit_drops": "transmit_drops_per_second",
                    "received_bytes_total": "received_bytes_total",
                    "transmitted_bytes_total": "transmitted_bytes_total"
                }

                value = result["value"]

                if metric_name == "status":
                    interfaces[device]["is_up"] = value == 1
                    interfaces[device]["status"] = (
                        "up" if value == 1 else "down"
                    )
                else:
                    field = field_mapping[metric_name]
                    interfaces[device][field] = round(value, 2)

        interface_list = sorted(
            interfaces.values(),
            key=lambda item: item["name"]
        )

        active = sum(
            1 for item in interface_list
            if item["status"] == "up"
        )

        inactive = sum(
            1 for item in interface_list
            if item["status"] == "down"
        )

        unknown = sum(
            1 for item in interface_list
            if item["status"] == "unknown"
        )

        return {
            "total": len(interface_list),
            "active": active,
            "inactive": inactive,
            "unknown": unknown,
            "interfaces": interface_list
        }


    def get_interface_history(self, hours=1):
        end = datetime.now(timezone.utc)
        start = end - timedelta(hours=hours)

        queries = {
            "receive": (
                f'sum by (device) (rate('
                f'node_network_receive_bytes_total'
                f'{{{NETWORK_DEVICE_FILTER}}}[5m]))'
            ),
            "transmit": (
                f'sum by (device) (rate('
                f'node_network_transmit_bytes_total'
                f'{{{NETWORK_DEVICE_FILTER}}}[5m]))'
            )
        }

        interfaces = {}

        for metric_name, query in queries.items():
            response = requests.get(
                f"{PROMETHEUS_URL}/api/v1/query_range",
                params={
                    "query": query,
                    "start": start.timestamp(),
                    "end": end.timestamp(),
                    "step": "60s"
                },
                timeout=20
            )

            response.raise_for_status()

            results = response.json()["data"]["result"]

            for result in results:
                device = result.get("metric", {}).get("device")

                if not device:
                    continue

                if device not in interfaces:
                    interfaces[device] = {
                        "interface": device,
                        "receive": [],
                        "transmit": []
                    }

                interfaces[device][metric_name] = [
                    {
                        "timestamp": int(float(point[0])),
                        "value": round(float(point[1]), 2)
                    }
                    for point in result.get("values", [])
                ]

        return {
            "hours": hours,
            "interfaces": sorted(
                interfaces.values(),
                key=lambda item: item["interface"]
            )
        }

    def get_overview(self):

        cpu = self.query_metric(
            '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)'
        )

        memory = self.query_metric(
            '(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100'
        )

        disk = self.query_metric(
            'max((1 - (node_filesystem_avail_bytes{mountpoint="/",fstype!~"tmpfs|overlay"} / node_filesystem_size_bytes{mountpoint="/",fstype!~"tmpfs|overlay"})) * 100)'
        )

        network_rx = self.query_metric(
            f'sum(rate(node_network_receive_bytes_total{{{NETWORK_DEVICE_FILTER}}}[5m]))'
        )

        network_tx = self.query_metric(
            f'sum(rate(node_network_transmit_bytes_total{{{NETWORK_DEVICE_FILTER}}}[5m]))'
        )

        return {
            "cpu_usage_percent": cpu,
            "memory_usage_percent": memory,
            "disk_usage_percent": disk,
            "network_receive_bytes_per_second": network_rx,
            "network_transmit_bytes_per_second": network_tx
        }


prometheus_service = PrometheusService()
