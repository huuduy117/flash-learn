# FlashLearn - Smart Flashcard Learning App

Ứng dụng học flashcard thông minh với AI-powered spaced repetition.

## 🚀 Chạy ứng dụng

### Cách 1: Chạy cả frontend và backend cùng lúc (Khuyến nghị)

```bash
# Từ thư mục root project
npm run dev
```

Lệnh này sẽ tự động chạy:

- Backend server trên `http://localhost:3000`
- Frontend server trên `http://localhost:3001`

### Cách 2: Chạy riêng từng phần

```bash
# Backend
npm run dev:backend
# hoặc
cd backend && npm run dev

# Frontend (terminal khác)
npm run dev:frontend
# hoặc
cd frontend && npm run dev -- -p 3001
```

## 📋 Cài đặt dependencies

```bash
# Cài tất cả dependencies
npm run install:all

# Hoặc cài riêng từng phần
npm install                    # root
cd backend && npm install      # backend
cd frontend && npm install     # frontend
```

## 🗄️ Database Setup

1. Đảm bảo MySQL đang chạy trên localhost:3306
2. Import schema: `backend/db/schema.sql`
3. Cấu hình kết nối trong `backend/.env`

## 🌐 Truy cập

- Frontend: `http://localhost:3001`
- Backend API: `http://localhost:3000/api`

## 🛠️ Tech Stack

- **Backend**: Node.js + Express + TypeScript + MySQL + JWT
- **Frontend**: Next.js + React + TypeScript + shadcn/ui
- **AI**: Mock implementation (sẵn sàng tích hợp OpenAI)

## 📁 Cấu trúc project

```
flashlearn/
├── backend/          # Express API server
├── frontend/         # Next.js web app
├── package.json      # Root scripts
└── README.md
```
