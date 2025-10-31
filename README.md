# WhatsApp Moderation Platform

This repository delivers a production-ready WhatsApp moderation stack with:

- **bot-service**: WhatsApp automation service enforcing hard rules and AI-driven moderation.
- **ai-service**: Lightweight classification microservice supporting heuristics, embeddings, and active learning.
- **admin-panel**: Secure dashboard (backend + React frontend) for remote management.
- **storage**: Shared persistence layer (JSON-based for simplicity) plus append-only logs.

## Architecture Overview

```
WhatsApp Groups  -->  bot-service  -->  storage/logs
                          |              ^
                          | REST API     |
                          v              |
                     ai-service <--------+
                          ^
                          | REST API
                          v
                   admin-panel backend  <--->  admin-panel frontend
```

Key principles:

- **Whitelist always wins**: the bot never moderates whitelisted numbers.
- **Layered defense**: regex hard-rules, invite link filtering, AI moderation, and harassment thresholds.
- **Active learning**: `/teach` command, dashboard training screen, and review feedback loops feed back into `ai-service` datasets.
- **Audit-ready**: JSONL logs for moderation events and configuration changes.
- **Secure APIs**: every internal endpoint requires API tokens or JWT-based auth.

## Prerequisites

- Node.js 20+ and npm **or** Docker / Docker Compose
- For WhatsApp pairing, an interactive shell or PM2-managed process is recommended.
- An OpenAI API key (or compatible moderation endpoint) if you plan to extend the classifier beyond heuristics.

## Environment Files

Each service ships with its own `.env.example`. Duplicate them into `.env` to customize secrets and ports.

- `bot-service/.env.example`
- `ai-service/.env.example`
- `admin-panel/backend/.env.example`
- `admin-panel/frontend/.env.example`

> 🇪🇸 **Nota**: Copia cada archivo `.env.example` a `.env` y actualiza los tokens, URL internas y claves API antes de desplegar (`cp bot-service/.env.example bot-service/.env`).

## Running with Docker Compose

```bash
# 🇪🇸 Construye las imágenes y levanta todo el stack en segundo plano
docker compose up --build -d
```

Services exposed locally:

- `bot-service` at http://localhost:3001 (protected API)
- `ai-service` at http://localhost:4000
- `admin-panel` backend at http://localhost:5000
- `admin-panel` frontend at http://localhost:5173 (points to backend)

Logs and storage will persist under the `./logs` and `./storage` directories.

To inspect logs:

```bash
# 🇪🇸 Muestra los últimos eventos del bot en la terminal
tail -f logs/moderation.jsonl
```

## Manual Installation (without Docker)

1. Install dependencies (choose one of the following options).

   ```bash
   # Option 1: install everything at once using npm workspaces (recommended)
   # 🇪🇸 Ejecuta esto en la raíz del repositorio para instalar todas las dependencias
   npm install

   # Option 2: install service-by-service (útil si quieres aislar entornos)
   # 🇪🇸 Instala dependencias del bot y del servicio de IA manualmente
   cd bot-service && npm install && cd ..
   cd ai-service && npm install && cd ..
   cd admin-panel/backend && npm install && cd ../..
   cd admin-panel/frontend && npm install && cd ../..
   ```

2. Start services (use separate terminals or a process manager).

   ```bash
   # 🇪🇸 Inicia el bot y la API de IA usando pm2 para resiliencia
   cd bot-service && pm2 start src/index.mjs --name bot-service && cd ..
   cd ai-service && pm2 start src/index.mjs --name ai-service && cd ..
   cd admin-panel/backend && pm2 start src/index.mjs --name admin-backend && cd ../..
   cd admin-panel/frontend && npm run dev -- --host 0.0.0.0 --port 5173
   ```

   You can also run each service with `npm run dev` during development (uses nodemon / Vite).

3. Pair the WhatsApp session: the bot logs a QR code via stdout on first boot. Scan it with the WhatsApp mobile app (`Linked devices`).

   > 🇪🇸 Mantén la terminal visible durante el primer arranque del bot para escanear el QR desde tu teléfono.

4. Access the dashboard at `http://localhost:5173`. Login using the credentials defined in `storage/admin-users.json` or the `.env` defaults (`admin@example.com` / `ChangeMe123`).

   > 🇪🇸 Cambia la contraseña del superadmin inmediatamente desde la sección de administradores.

## Configuration & Storage

- `storage/config.json` – core moderation settings, whitelist, regex rules, group rules.
- `storage/admin-users.json` – admin accounts (bcrypt hashes).
- `storage/ai/` – AI training samples, metrics, and feedback history.
- `logs/moderation.jsonl` – append-only moderation events (one JSON per line).
- `logs/audit.jsonl` – configuration change log.

The `bot-service` watches `config.json` for live changes. Updating via dashboard automatically persists to disk and triggers a reload event.

> 🇪🇸 No edites manualmente los JSON mientras el bot está activo; usa el panel para evitar estados inconsistentes.

## WhatsApp Bot Behavior

- Hard rules remove messages containing invite links or custom regex patterns.
- AI classification enriches moderation decisions with labels, scores, and suggested actions.
- Harassment detection is threshold-driven and can warn instead of kicking (configurable).
- Admin commands (only WhatsApp group admins recognized via `storage/config.json`):
  - `/status`
  - `/rules`
  - `/ban <number>`
  - `/whitelist add|remove <number>`
  - `/regex add|remove <pattern>`
  - `/regex list [page]`
  - `/teach <text>`
  - `/help`

Responses are friendly and concise. Errors are DM'd to the admin rather than posted publicly.

## AI Service Details

- Combines invite-link heuristics, keyword checks, and lightweight embedding similarity.
- `/classify` returns action recommendations (`kick`, `delete_only`, `flag_for_review`, `allow`).
- `/teach` stores new examples; `/review/feedback` adjusts metrics and precision/recall estimates.
- Metrics endpoint powers the dashboard analytics view.

> 🇪🇸 Amplía `classifier.mjs` con modelos externos si necesitas detección avanzada; configura la clave `OPENAI_API_KEY` en `.env`.

## Admin Dashboard Features

- Live service status and configuration snapshot.
- Moderation log viewer with basic filtering.
- Config editors for rules, thresholds, whitelist, regex patterns.
- AI training workflow with sample submission and metrics visualization.
- Multi-admin management with role-based access control.

The backend proxies secure requests to the bot and AI services, injecting API tokens server-side so they never reach the browser for non-superadmin roles.

## Security Considerations

- Never expose the dashboard or internal APIs without HTTPS and strong passwords.
- Rotate `BOT_SERVICE_API_TOKEN`, `AI_SERVICE_TOKEN`, and `ADMIN_JWT_SECRET` regularly.
- Lock down Docker publish ports if deploying behind a reverse proxy.
- Store WhatsApp session data on encrypted disks if possible.

> 🇪🇸 Configura un firewall (ufw/iptables) para permitir solo el tráfico web necesario y limita el acceso SSH.

## Active Learning Workflow

1. The bot flags ambiguous messages (`flagged_for_review`).
2. Moderators review entries via the dashboard and label them (`Mark as spam/harassment/allowed`).
3. Dashboard sends samples to `ai-service` (`/teach`) and records feedback for metrics.
4. Updated embeddings and counters improve detection accuracy over time.

> 🇪🇸 Programa tareas cron para respaldar `storage/ai` y `logs` y conservar el historial de entrenamiento.

## Extending the System

- Replace JSON storage with SQLite/Postgres by swapping `storage.mjs` and `dataStore.mjs` implementations.
- Integrate external notification channels (Slack/Email) by hooking into `bot-service` moderation events.
- Enhance UI/UX with charts or WebSocket-based live updates.

Enjoy safeguarding your WhatsApp communities! 🛡️
