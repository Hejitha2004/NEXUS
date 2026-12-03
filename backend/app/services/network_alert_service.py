
from datetime import datetime, timezone

from app.services.prometheus_service import prometheus_service


class NetworkAlertService:

    HIGH_TRAFFIC_THRESHOLD = 1024 * 1024  # 1 MB/s
    HIGH_ERROR_THRESHOLD = 1
    HIGH_DROP_THRESHOLD = 1

    def get_network_alerts(self):
        interface_data = prometheus_service.get_network_interfaces()

        alerts = []

        for interface in interface_data.get("interfaces", []):
            name = interface["name"]
            status = interface.get("status", "unknown")

            receive_rate = interface.get(
                "receive_bytes_per_second", 0
            )
            transmit_rate = interface.get(
                "transmit_bytes_per_second", 0
            )

            receive_errors = interface.get(
                "receive_errors_per_second", 0
            )
            transmit_errors = interface.get(
                "transmit_errors_per_second", 0
            )

            receive_drops = interface.get(
                "receive_drops_per_second", 0
            )
            transmit_drops = interface.get(
                "transmit_drops_per_second", 0
            )

            if status == "down":
                alerts.append({
                    "type": "interface_offline",
                    "severity": "critical",
                    "interface": name,
                    "message": f"Network interface {name} is offline."
                })

            elif status == "unknown":
                alerts.append({
                    "type": "interface_status_unknown",
                    "severity": "warning",
                    "interface": name,
                    "message": (
                        f"Status of network interface {name} "
                        "is unavailable."
                    )
                })

            total_traffic = receive_rate + transmit_rate

            if total_traffic >= self.HIGH_TRAFFIC_THRESHOLD:
                alerts.append({
                    "type": "high_network_traffic",
                    "severity": "warning",
                    "interface": name,
                    "value": round(total_traffic, 2),
                    "message": (
                        f"High network traffic detected on {name}."
                    )
                })

            total_errors = receive_errors + transmit_errors

            if total_errors >= self.HIGH_ERROR_THRESHOLD:
                alerts.append({
                    "type": "network_errors",
                    "severity": "critical",
                    "interface": name,
                    "value": round(total_errors, 2),
                    "message": (
                        f"Network packet errors detected on {name}."
                    )
                })

            total_drops = receive_drops + transmit_drops

            if total_drops >= self.HIGH_DROP_THRESHOLD:
                alerts.append({
                    "type": "network_packet_drops",
                    "severity": "warning",
                    "interface": name,
                    "value": round(total_drops, 2),
                    "message": (
                        f"Network packet drops detected on {name}."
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


network_alert_service = NetworkAlertService()

