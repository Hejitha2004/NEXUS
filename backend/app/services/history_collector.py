
import asyncio

from app.services.history_service import history_service


COLLECTION_INTERVAL = 15


async def collect_container_metrics():
    while True:
        try:
            collected = await asyncio.to_thread(
                history_service.collect_metrics
            )

            print(
                f"NEXUS: Collected historical metrics "
                f"for {collected} containers"
            )

        except Exception as error:
            print(f"NEXUS history collector error: {error}")

        await asyncio.sleep(COLLECTION_INTERVAL)
