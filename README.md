# SelfpieBlink v2 (Production Microservices Architecture)

SelfpieBlink v2 is a horizontally scalable, deploy-ready rebuild of the Selfpie smart grocery checkout & queue-buster platform.

## Architecture

```text
Frontend (React 19 + Vite SPA -> Netlify / Vercel)
        │
        ▼
API Gateway (Express Proxy + Rate Limiter + CORS -> :8080)
   ├── /api/auth, /api/shops, /api/settings                 ──► auth-store-service (:5001)
   ├── /api/inventory, /api/ai-match                        ──► catalog-inventory-service (:5002)
   │      └── Option A: Gemini 2.5 Flash ─► (optional) LoRA POST /api/correct (:8000)
   ├── /api/checkout, /api/orders, /api/history, /api/config ─► order-payment-service (:5003)
   └── /socket.io (WebSockets)                              ──► realtime-service (:5004)
                                                                    ▲
                                                                    │ Redis Pub/Sub (selfpie:events)
                                       catalog-inventory + order-payment
```

---

## Option 1: Direct Terminal / CLI Execution (No Docker Daemon Required)

Use this workflow when Docker Desktop is stopped or during local development.

### Prerequisites
- Node.js 20+
- MongoDB running locally on `127.0.0.1:27017` (or a MongoDB Atlas URI)
- Redis running locally on `127.0.0.1:6379` (optional for single-node local testing; required for multi-instance Redis pub/sub)

### 1. Configure `.env` in each service
Copy `.env.example` to `.env` inside `gateway/`, `services/auth-store-service/`, `services/catalog-inventory-service/`, `services/order-payment-service/`, `services/realtime-service/`, and `frontend/`.
Ensure `JWT_SECRET`, `GATE_PASS_SECRET`, and `INTERNAL_SERVICE_SECRET` match across services.

### 2. Start Backend Services & Gateway (separate PowerShell terminals)
```powershell
# Terminal 1: Auth & Store Service (port 5001)
cd services\auth-store-service
npm start

# Terminal 2: Catalog & Inventory Service (port 5002)
cd services\catalog-inventory-service
npm start

# Terminal 3: Order & Payment Service (port 5003)
cd services\order-payment-service
npm start

# Terminal 4: Realtime Socket.io Service (port 5004)
cd services\realtime-service
npm start

# Terminal 5: API Gateway (port 8080)
cd gateway
npm start
```

### 3. Start Frontend SPA
```powershell
# Terminal 6: React + Vite dev server (port 5173)
cd frontend
npm run dev
```

### 4. (Optional Local GPU/CPU) Start Sibling LoRA OCR Server (`D:\OCR\ocr`)
When running locally with `OCR_PROVIDER=custom_lora` and `LORA_OCR_URL=http://127.0.0.1:8000` in `services/catalog-inventory-service/.env`:
```powershell
cd D:\OCR\ocr
.\venv\Scripts\Activate.ps1
$env:PYTHONPATH = "."
python -m uvicorn webapp.main:app --host 127.0.0.1 --port 8000
```
*If `LORA_OCR_URL` is unset, offline, or times out (`LORA_OCR_TIMEOUT_MS=3000`), `catalog-inventory-service` automatically falls back to Gemini's `{ matched, unmatched }` response.*

---

## Option 2: Docker Compose Execution (Requires Docker Desktop Running)

1. Copy `.env.example` to `.env` at the repository root and set your secrets.
   - To let the containerized `catalog-inventory-service` reach the host FastAPI LoRA server on port `8000`, set `OCR_PROVIDER=custom_lora` and `LORA_OCR_URL=http://host.docker.internal:8000`.
2. Start, inspect, and stop the cluster:
```bash
# Build & start all containers
docker compose up -d --build

# Check cluster health
curl http://localhost:8080/health/cluster

# Follow logs
docker compose logs -f gateway catalog-inventory-service order-payment-service

# Stop and remove containers
docker compose down
```

---

## Cloud Deployment (Render + Netlify / Vercel)

- **Render (`render.yaml`)**: Blueprint deploys `gateway` and all 4 microservices from their respective directories (`gateway`, `services/*`).
  - **Important for Production**: Leave `LORA_OCR_URL` unset (or set `OCR_PROVIDER=gemini`) on Render so `/api/ai-match/:shopId` skips the local GPU LoRA step cleanly with zero added latency.
- **Netlify (`netlify.toml`)**: Builds `frontend/` (`npm run build` &rarr; `dist/`) with SPA fallback `/* -> /index.html`. Set `VITE_API_URL` to your Render Gateway URL.
- **Vercel (`frontend/vercel.json`)**: Set Root Directory to `frontend` and `VITE_API_URL` to your Render Gateway URL.
