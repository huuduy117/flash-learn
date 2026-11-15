# Interview Demo Instructions

## Quick Start

### Option 1: PowerShell Script (Recommended)
```powershell
# Run from project root
.\start-demo.ps1
```

### Option 2: Batch File (Double-click to run)
```
start-demo.bat
```

### Option 3: Manual Start (if scripts don't work)

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
# Runs on http://localhost:5000
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
# Runs on http://localhost:3001
```

---

## Server URLs

| Service | URL | Description |
|---------|-----|-------------|
| Backend API | http://localhost:5000 | Express + TypeScript API |
| Frontend | http://localhost:3001 | Next.js React App |
| Health Check | http://localhost:5000/api/health | API health endpoint |

---

## Demo Checklist

### Before Interview
- [ ] Run `start-demo.ps1` (or `start-demo.bat`)
- [ ] Verify both servers start without errors
- [ ] Open http://localhost:3001 in browser
- [ ] Test key features:
  - [ ] User authentication (login/register)
  - [ ] Create/view flashcard decks
  - [ ] Study sessions
  - [ ] AI features (if applicable)

### Key API Endpoints (Backend)
- `GET /api/health` - Health check
- `POST /api/auth/register` - Register user
- `POST /api/auth/login` - Login user
- `GET /api/decks` - List decks
- `POST /api/decks` - Create deck
- `GET /api/cards` - List cards
- `POST /api/sessions` - Create study session

### Environment Variables
Make sure `.env` files are configured:
- `backend/.env` - Database, JWT secrets, AI keys
- `frontend/.env.local` - API URL, analytics

---

## Troubleshooting

### Port Already in Use
```powershell
# Find and kill process on port 5000
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Find and kill process on port 3001
netstat -ano | findstr :3001
taskkill /PID <PID> /F
```

### Dependencies Not Installed
```bash
# Backend
cd backend && npm install

# Frontend
cd frontend && npm install
```

### Database Connection Issues
- Check `backend/.env` for correct DATABASE_URL
- Ensure PostgreSQL is running
- Run migrations if needed: `cd backend && npm run db:migrate`

---

## Interview Tips

1. **Keep both terminal windows visible** - shows you understand full-stack architecture
2. **Explain the tech stack** when showing features:
   - Backend: Express 5, TypeScript, PostgreSQL, Prisma/Supabase
   - Frontend: Next.js 16, React 19, Tailwind CSS, TanStack Query
3. **Highlight key features**:
   - JWT authentication
   - RESTful API design
   - Real-time study sessions
   - AI-powered flashcard generation
4. **Show code structure** if asked - organized by feature (routes, controllers, services)

---

Good luck! 🚀