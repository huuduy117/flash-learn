-- ============================================================================
-- MIGRATION SCRIPT: Supabase (PostgreSQL) -> Laragon Local (PostgreSQL)
-- ============================================================================
-- Để chạy: psql -U postgres -h localhost -p 5432 -f migrate-supabase-to-laragon.sql
-- ============================================================================

-- 1. Tạo database local
CREATE DATABASE flashcard_app;

-- 2. Tạo user local (thay 'your_password' bằng mật khẩu thực tế của bạn)
-- CREATE USER flashcard_user WITH PASSWORD 'your_password';
-- GRANT ALL PRIVILEGES ON DATABASE flashcard_app TO flashcard_user;

-- 3. Kết nối vào database flashcard_app
-- \c flashcard_app

-- 4. Chạy schema (nội dung từ backend/db/schema.sql)
-- CREATE TABLE IF NOT EXISTS users (...);
-- ...

-- ============================================================================
-- LƯU Ý: Nếu Laragon của bạn dùng MySQL/MariaDB (mặc định), bạn cần:
-- 1. Cài đặt driver MySQL: npm install mysql2
-- 2. Thay đổi backend/db/index.ts từ pg sang mysql2
-- 3. Chạy script migrate-supabase-to-laragon-mysql.sql thay thế
-- ============================================================================
