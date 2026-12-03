# NEXUS – Container & Network Infrastructure Monitoring Platform

NEXUS is a container and network infrastructure monitoring platform designed to provide centralized visibility into Docker environments and host infrastructure.

The platform combines a React dashboard, FastAPI backend, Docker Engine integration and Prometheus-based monitoring to display infrastructure metrics, container performance, network activity and alerts.

## Key Features

### Dashboard and Infrastructure Monitoring
- Centralized infrastructure overview
- Live CPU, memory and disk utilization
- Historical infrastructure performance charts
- Prometheus monitoring target status
- Automatic dashboard data refresh

### Docker Container Management
- List and inspect Docker containers
- Monitor container status and health
- View container CPU and memory utilization
- Monitor container network traffic
- Start, stop and restart containers
- View container restart counts and uptime
- Historical container performance metrics

### Network Monitoring
- Monitor network interfaces
- View receive and transmit traffic rates
- Track packet statistics, errors and drops
- View historical network traffic
- Identify network interface status issues

### Alert Monitoring
- Docker container status alerts
- Container health alerts
- High CPU and memory utilization warnings
- Container restart warnings
- Network interface and traffic alerts

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Charts | Recharts |
| HTTP Client | Axios |
| Backend | Python, FastAPI |
| API Server | Uvicorn |
| Container Management | Docker Engine, Docker SDK |
| Infrastructure Monitoring | Prometheus |
| Container Metrics | cAdvisor |
| Host Metrics | Node Exporter |
| Monitoring Dashboard | Grafana |
| Historical Storage | SQLite |
| Deployment and Services | Docker Compose |
| Development Environment | Ubuntu Linux |

## System Architecture

```text
                  NEXUS WEB DASHBOARD
                    React + Vite
                         |
                         | REST API
                         |
                  FastAPI BACKEND
                         |
             +-----------+-----------+
             |           |           |
          Docker     Prometheus   SQLite
          Engine       API       Database
             |           |
       Containers    Monitoring
             |           |
          cAdvisor   Node Exporter
             |           |
             +----- Prometheus -----+
                         |
                       Grafana
```

## Project Structure

```text
NEXUS/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── schemas/
│   │   └── services/
│   ├── data/
│   ├── Dockerfile
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── index.css
│   ├── Dockerfile
│   └── package.json
│
├── monitoring/
│   ├── prometheus/
│   └── grafana/
│
├── database/
├── docs/
├── scripts/
│
├── compose.yaml
├── .env.example
├── .gitignore
└── README.md
```

## Prerequisites

Install the following software before running NEXUS:

- Ubuntu Linux
- Docker Engine
- Docker Compose plugin
- Python 3
- Node.js and npm
- Git

## Installation and Setup

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd NEXUS
```

If you already have the project locally, navigate to its directory instead.

### 2. Start the monitoring infrastructure

```bash
sudo docker compose up -d
```

Check the running services:

```bash
sudo docker compose ps
```

Monitoring services:

| Service | URL |
|---|---|
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3000 |
| cAdvisor | http://localhost:8081 |
| Node Exporter | http://localhost:9100 |

### 3. Configure the backend

```bash
cd ~/NEXUS/backend

python3 -m venv .venv
source .venv/bin/activate

pip install -r requirements.txt
```

Start the backend:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Backend API:

http://localhost:8000

Interactive API documentation:

http://localhost:8000/docs

### 4. Configure the frontend

Open another terminal:

```bash
cd ~/NEXUS/frontend

npm install
```

Start the frontend development server:

```bash
npm run dev
```

Open the dashboard:

http://localhost:5173

### 5. Build the frontend for production

```bash
cd ~/NEXUS/frontend
npm run build
```

The production build is generated in the `frontend/dist/` directory.

## Backend API Endpoints

### General

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Backend information |
| GET | `/api/v1/health` | Backend health check |

### Docker Management

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/docker/containers` | List containers |
| GET | `/api/v1/docker/containers/{id}/stats` | Container performance |
| POST | `/api/v1/docker/containers/{id}/start` | Start a container |
| POST | `/api/v1/docker/containers/{id}/stop` | Stop a container |
| POST | `/api/v1/docker/containers/{id}/restart` | Restart a container |
| GET | `/api/v1/docker/containers/{id}/history` | Historical container metrics |
| GET | `/api/v1/docker/alerts` | Container alerts |

### Infrastructure Monitoring

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/metrics/overview` | Infrastructure overview |
| GET | `/api/v1/metrics/history` | Historical metrics |
| GET | `/api/v1/metrics/targets` | Prometheus target status |

### Network Monitoring

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/metrics/network/interfaces` | Network interfaces |
| GET | `/api/v1/metrics/network/interfaces/history` | Historical interface metrics |
| GET | `/api/v1/metrics/network/alerts` | Network alerts |

## Monitoring and Data Collection

NEXUS uses Prometheus to collect and query infrastructure metrics.

- **Prometheus:** Stores and queries time-series monitoring data.
- **Node Exporter:** Exposes host-level metrics.
- **cAdvisor:** Exposes Docker container resource metrics.
- **Grafana:** Provides monitoring and visualization capabilities.
- **SQLite:** Stores historical container performance samples collected by the backend.

The backend retrieves monitoring data and provides REST API endpoints for the React dashboard.

## Verification

Check backend health:

```bash
curl http://localhost:8000/api/v1/health
```

Check Docker containers:

```bash
curl http://localhost:8000/api/v1/docker/containers
```

Check Prometheus targets:

```bash
curl http://localhost:8000/api/v1/metrics/targets
```

Check infrastructure metrics:

```bash
curl http://localhost:8000/api/v1/metrics/overview
```

## Stopping the Platform

Stop the monitoring services:

```bash
cd ~/NEXUS
sudo docker compose down
```

To stop the frontend and backend development servers, press `Ctrl+C` in their respective terminals.

## Project Objectives

NEXUS was developed to demonstrate practical knowledge and implementation skills in:

- Docker container administration and lifecycle management
- Container networking and infrastructure monitoring
- REST API development using FastAPI
- Frontend development using React
- Prometheus-based metrics collection
- Linux system administration
- Historical monitoring and alert generation
- Multi-service infrastructure deployment using Docker Compose

## Future Enhancements

Potential future improvements include:

- User authentication and role-based access control
- Advanced alert notification integrations
- Container log aggregation
- Infrastructure reporting and export
- Production deployment and security hardening

## License

This project is intended for educational and portfolio purposes. Add a license file if you intend to distribute it under a specific open-source license.
