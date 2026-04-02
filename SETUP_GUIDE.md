# 🔧 SETUP & INSTALLATION GUIDE

## Step-by-Step Setup for All Fixes

---

## 1️⃣ BACKEND SETUP

### Prerequisites

- Node.js 18+
- npm or yarn
- MySQL database

### Installation

#### Step 1: Install Dependencies

```bash
cd backend
npm install
```

If you need to add specific packages:

```bash
npm install openai axios express bcrypt dotenv cors
npm install --save-dev @types/express @types/node typescript ts-node
```

#### Step 2: Environment Configuration

**Create `backend/.env` file:**

```bash
cp .env.example .env
```

**Edit `backend/.env` and add:**

```env
# Database
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=flashlearn

# Server
PORT=3000
NODE_ENV=development

# JWT
JWT_SECRET=your-super-secret-jwt-key-min-32-characters

# OpenAI API Key (REQUIRED for AI generation)
OPENAI_API_KEY=sk-your-actual-openai-api-key-here
```

#### Step 3: Get OpenAI API Key

1. Go to https://platform.openai.com/api-keys
2. Sign in or create account
3. Click "Create new secret key"
4. Copy the key (starts with `sk-`)
5. Paste into `OPENAI_API_KEY=` in `.env`

**⚠️ Important:**

- Keep this key secret!
- Do NOT commit to Git
- Regenerate if accidentally exposed

#### Step 4: Database Setup

**Create database:**

```sql
CREATE DATABASE flashlearn;
USE flashlearn;
```

**Run schema:**

```bash
# Copy the SQL from backend/db/schema.sql and run it
mysql -u root -p flashlearn < backend/db/schema.sql
```

#### Step 5: Start Backend Server

```bash
npm run dev
```

**Expected output:**

```
Server running on port 3000
```

**Test backend:**

```bash
curl http://localhost:3000/api/health
```

**Should respond:**

```json
{
  "ok": true,
  "service": "FlashLearn API",
  "time": "2024-04-02T...",
  "requestPath": "/api/health"
}
```

---

## 2️⃣ FRONTEND SETUP

### Prerequisites

- Node.js 18+
- npm or yarn
- Backend running on port 3000

### Installation

#### Step 1: Install Dependencies

```bash
cd frontend
npm install
```

The frontend already has all needed packages configured.

#### Step 2: Environment Configuration (Optional)

**Frontend uses environment from backend automatically**

If needed, create `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3000/api
```

#### Step 3: Start Frontend Dev Server

```bash
npm run dev
```

**Expected output:**

```
> next dev

  ▲ Next.js 14.x.x
  - Local:        http://localhost:3000
  - Environments: .env.local

✓ Ready in 1234ms
```

#### Step 4: Open in Browser

```
http://localhost:3000/login
```

---

## 3️⃣ VERIFY ALL FIXES ARE WORKING

### Test Checklist

#### ✅ Test 1: Auth & Session Persistence

```bash
# 1. Go to http://localhost:3000/login
# 2. Sign up: test@example.com / password123
# 3. Check DevTools → Application → localStorage
#    Should see: token, user
# 4. Refresh page
# 5. Should still be logged in ✅
```

#### ✅ Test 2: Create Deck

```bash
# 1. Click "New Deck"
# 2. Fill in:
#    - Name: "React Basics"
#    - Topic: "Web Development"
# 3. Click "Create"
# 4. Should see deck in list ✅
```

#### ✅ Test 3: AI Generation

```bash
# 1. Click on deck you created
# 2. Click "Generate with AI" button
# 3. Enter topic: "React Hooks"
# 4. Select count: 5
# 5. Click "Generate Cards"
# 6. Wait ~3-5 seconds
# 7. Should see 5 new cards generated ✅
```

#### ✅ Test 4: Edit Deck

```bash
# 1. Hover over deck
# 2. Click three dots menu
# 3. Click "Edit deck"
# 4. Change name to "React Advanced"
# 5. Click "Save Changes"
# 6. Deck name should update ✅
```

#### ✅ Test 5: Delete Deck

```bash
# 1. Hover over deck
# 2. Click three dots menu
# 3. Click "Delete"
# 4. Confirm
# 5. Deck should disappear ✅
```

#### ✅ Test 6: Edit/Delete Cards

```bash
# 1. Open a deck with cards
# 2. Hover over card
# 3. Try edit button - should open edit dialog
# 4. Try delete button - should remove card
# 5. Both should show success toast ✅
```

---

## 🐛 TROUBLESHOOTING SETUP

### Backend Won't Start

**Error: "Port 3000 already in use"**

```bash
# Find and kill process on port 3000
# Windows:
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Mac/Linux:
lsof -i :3000
kill -9 <PID>
```

**Error: "Cannot find module 'openai'"**

```bash
cd backend
npm install openai
```

**Error: "ECONNREFUSED" - Database not connected**

```bash
# Make sure MySQL is running
# Check DB credentials in .env
# Verify database exists:
mysql -u root -p -e "SHOW DATABASES;"
```

### Frontend Won't Start

**Error: "Cannot find module '@/lib/api-client'"**

```bash
# Path aliases issue, restart dev server:
npm run dev
```

**Error: "Connection refused"**

```bash
# Make sure backend is running on port 3000
# Check: http://localhost:3000/api/health
```

### AI Generation Not Working

**Error: "OPENAI_API_KEY is not configured"**

```bash
# 1. Check backend/.env has OPENAI_API_KEY
# 2. Restart backend server
# 3. Try again
```

**Error: "API returned error"**

```bash
# 1. Verify API key is valid (not expired)
# 2. Check account has credits
# 3. Check rate limits not exceeded
# 4. Look at server logs for details
```

**Error: "Failed to parse response"**

```bash
# 1. This usually means OpenAI returned unexpected format
# 2. Retry - has auto-retry mechanism
# 3. Check server logs
```

---

## 📋 PRODUCTION DEPLOYMENT

### Before Going Live

- [ ] Create strong JWT_SECRET (min 32 chars, random)
- [ ] Add real database credentials
- [ ] Set NODE_ENV=production
- [ ] Enable HTTPS
- [ ] Add rate limiting
- [ ] Set up monitoring/logging
- [ ] Add error tracking (Sentry)
- [ ] Test all features thoroughly

### Environment Files

**.env (Backend - Production)**

```env
DB_HOST=prod-mysql-instance
DB_USER=prod_user
DB_PASSWORD=very-secure-password
NODE_ENV=production
PORT=3000
JWT_SECRET=generate-random-32-char-string
OPENAI_API_KEY=sk-your-production-key
```

### Docker Setup (Optional)

**Dockerfile (Backend)**

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

**docker-compose.yml**

```yaml
version: "3.8"
services:
  backend:
    build: ./backend
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=mysql://...
      - OPENAI_API_KEY=${OPENAI_API_KEY}

  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
```

---

## ✅ FINAL CHECKLIST

- [ ] Backend `.env` configured with OPENAI_API_KEY
- [ ] Database created and schema loaded
- [ ] Backend running on http://localhost:3000
- [ ] Frontend running on http://localhost:3000
- [ ] Can sign up and login
- [ ] Token persists after refresh
- [ ] Can create decks
- [ ] AI generation works
- [ ] Can edit and delete decks
- [ ] Can edit and delete cards
- [ ] All error messages show as toasts

---

## 📞 GETTING HELP

If you encounter issues:

1. **Check the logs**
   - Backend: Terminal where you ran `npm run dev`
   - Frontend: Terminal where you ran `npm run dev`
   - Browser: DevTools Console

2. **Verify configuration**
   - Backend `.env` file exists
   - OPENAI_API_KEY is set and valid
   - Database is running

3. **Check documentation**
   - Review `IMPLEMENTATION_GUIDE.md`
   - Check `CODE_EXAMPLES.md`
   - Read error messages carefully

4. **Restart services**

   ```bash
   # Kill and restart backend
   npm run dev

   # In another terminal, restart frontend
   npm run dev
   ```

---

## 🎉 YOU'RE READY!

Once all checks pass, your app is fully functional with:

- ✅ Real AI generation
- ✅ Session persistence
- ✅ Full CRUD operations
- ✅ Error handling
- ✅ Toast notifications

**Start building! 🚀**
