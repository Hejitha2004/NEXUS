
import os
import sqlite3
import time

from app.services.docker_service import docker_service


BASE_DIR = os.path.dirname(
    os.path.dirname(
        os.path.dirname(os.path.abspath(__file__))
    )
)

DB_PATH = os.path.join(BASE_DIR, "data", "container_metrics.db")


class ContainerHistoryService:

    def __init__(self):
        os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
        self.initialize_database()

    def get_connection(self):
        connection = sqlite3.connect(DB_PATH, timeout=10)
        connection.row_factory = sqlite3.Row
        return connection

    def initialize_database(self):
        with self.get_connection() as connection:
            connection.execute("""
                CREATE TABLE IF NOT EXISTS container_metrics (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    container_id TEXT NOT NULL,
                    container_name TEXT NOT NULL,
                    timestamp REAL NOT NULL,
                    cpu_percent REAL NOT NULL,
                    memory_percent REAL NOT NULL,
                    memory_usage_bytes INTEGER NOT NULL,
                    network_rx_bytes INTEGER NOT NULL,
                    network_tx_bytes INTEGER NOT NULL
                )
            """)

            connection.execute("""
                CREATE INDEX IF NOT EXISTS idx_container_timestamp
                ON container_metrics(container_id, timestamp)
            """)

    def collect_metrics(self):
        containers = docker_service.get_containers()
        collected = 0

        for container in containers:
            if container["status"] != "running":
                continue

            try:
                stats = docker_service.get_container_stats(
                    container["id"]
                )

                if "error" in stats:
                    continue

                with self.get_connection() as connection:
                    connection.execute("""
                        INSERT INTO container_metrics (
                            container_id,
                            container_name,
                            timestamp,
                            cpu_percent,
                            memory_percent,
                            memory_usage_bytes,
                            network_rx_bytes,
                            network_tx_bytes
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """, (
                        container["id"],
                        container["name"],
                        time.time(),
                        stats["cpu_usage_percent"],
                        stats["memory_usage_percent"],
                        stats["memory_usage_bytes"],
                        stats["network_receive_bytes"],
                        stats["network_transmit_bytes"]
                    ))

                collected += 1

            except Exception as error:
                print(
                    f"NEXUS history collection failed for "
                    f"{container['name']}: {error}"
                )

        return collected

    def get_container_history(self, container_id, hours=1):
        cutoff = time.time() - (hours * 3600)

        with self.get_connection() as connection:
            rows = connection.execute("""
                SELECT
                    container_id,
                    container_name,
                    timestamp,
                    cpu_percent,
                    memory_percent,
                    memory_usage_bytes,
                    network_rx_bytes,
                    network_tx_bytes
                FROM container_metrics
                WHERE container_id = ?
                AND timestamp >= ?
                ORDER BY timestamp ASC
            """, (container_id, cutoff)).fetchall()

        history = [dict(row) for row in rows]

        return {
            "container_id": container_id,
            "hours": hours,
            "total_points": len(history),
            "history": history
        }

    def cleanup_old_metrics(self, days=7):
        cutoff = time.time() - (days * 86400)

        with self.get_connection() as connection:
            cursor = connection.execute("""
                DELETE FROM container_metrics
                WHERE timestamp < ?
            """, (cutoff,))

            return cursor.rowcount


history_service = ContainerHistoryService()
