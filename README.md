# DeskFlow — Support Ticket Triage Board

> **Divya Jain** · Roll No: 1084 · divyajain230851@acropolis.in

A full-stack MERN application for support ticket management with real-time SLA tracking, Kanban board view, and drag-and-drop support.

## 🔗 Live URLs

| Service  | URL |
|----------|-----|
| **Frontend** | https://deskflow-divya.netlify.app |
| **Backend API** | https://deskflow-divya.onrender.com |
| **GitHub** | https://github.com/DivyaJain7/bajaj_divya |

## 🏗️ Project Structure

```
bajaj_divya/
├── backend/          # Node.js + Express + MongoDB API
│   ├── models/
│   │   └── Ticket.js
│   ├── routes/
│   │   └── tickets.js
│   ├── server.js
│   └── package.json
└── frontend/         # React + Vite SPA
    ├── src/
    │   ├── api/
    │   │   └── tickets.js
    │   ├── components/
    │   │   ├── Board.jsx
    │   │   ├── CreateTicketModal.jsx
    │   │   ├── Filters.jsx
    │   │   ├── StatsStrip.jsx
    │   │   └── TicketCard.jsx
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── index.css
    └── package.json
```

## 🚀 Backend API

### Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/` | Health check |
| `POST` | `/tickets` | Create a ticket |
| `GET` | `/tickets` | List tickets (`?status`, `?priority`, `?breached=true`) |
| `GET` | `/tickets/stats` | Aggregate stats |
| `PATCH` | `/tickets/:id` | Update status (enforces transitions) |
| `DELETE` | `/tickets/:id` | Delete a ticket |

### Status Transitions

```
open → in_progress → resolved → closed
         ↑               ↑
         ↓               ↓
        open         in_progress
```

- Forward: one step at a time
- Backward: one step only (clears `resolvedAt` if moving back from resolved)
- Invalid transitions → `400` with clear message

### SLA Targets

| Priority | Target |
|----------|--------|
| urgent   | 1 hour |
| high     | 4 hours |
| medium   | 24 hours |
| low      | 72 hours |

## 🛠️ Local Development

### Backend

```bash
cd backend
npm install
cp .env.example .env   # fill in MONGO_URI
npm run dev
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env   # fill in VITE_API_URL=http://localhost:5000
npm run dev
```

## 🚢 Deployment

### Backend (Render)
1. Connect GitHub repo to [render.com](https://render.com)
2. Root directory: `backend`
3. Build command: `npm install`
4. Start command: `npm start`
5. Environment variables: `MONGO_URI`, `FRONTEND_URL`

### Frontend (Netlify)
1. Connect GitHub repo to [netlify.com](https://netlify.com)
2. Base directory: `frontend`
3. Build command: `npm run build`
4. Publish directory: `frontend/dist`
5. Environment variable: `VITE_API_URL=<your-render-url>`
