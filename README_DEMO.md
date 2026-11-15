# Quick Demo Startup Guide

## 🚀 One-Click Start

### Windows PowerShell (Right-click → Run with PowerShell)
```
start-demo.ps1
```

### Windows Batch (Double-click)
```
start-demo.bat
```

---

## What Happens

1. **Backend** starts on **http://localhost:5000** (Express + TypeScript)
2. **Frontend** starts on **http://localhost:3001** (Next.js 16 + React 19)
3. Two separate terminal windows open - keep both visible during demo

---

## Verify It's Working

| Check | URL | Expected |
|-------|-----|----------|
| Backend Health | http://localhost:5000/api/health | `{"ok":true,"service":"FlashLearn API"...}` |
| Frontend | http://localhost:3001 | FlashLearn app loads |

---

## Tech Stack to Mention

- **Backend**: Express 5, TypeScript, PostgreSQL (Supabase), JWT Auth
- **Frontend**: Next.js 16, React 19, Tailwind CSS, TanStack Query
- **AI**: OpenRouter (Nemotron 3 Ultra) for flashcard generation

---

## Stop Servers

Press `Ctrl+C` in each terminal window, or just close the windows.

---

**Good luck tomorrow! 🎯**