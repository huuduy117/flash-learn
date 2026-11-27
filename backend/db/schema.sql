-- PostgreSQL schema. Create the database first (e.g. `createdb flashcard_app`)
-- then run this file against it. Postgres has no "CREATE DATABASE IF NOT EXISTS"
-- and no "USE", since a connection is already bound to one database.

-- Users
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,
  avatar VARCHAR(255) NULL,
  streak INT NOT NULL DEFAULT 0,
  last_study_date DATE NULL,
  email_verified_at TIMESTAMP NULL,
  role TEXT NOT NULL CHECK(role IN ('user', 'admin')) DEFAULT 'user',
  onboarding_completed_at TIMESTAMP NULL,
  locale VARCHAR(8) NOT NULL DEFAULT 'en',
  daily_goal INT NOT NULL DEFAULT 20 CHECK(daily_goal >= 1 AND daily_goal <= 500),
  streak_freezes INT NOT NULL DEFAULT 1 CHECK(streak_freezes >= 0 AND streak_freezes <= 10),
  last_freeze_used_at DATE NULL,
  email_reminders_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_hour INT NOT NULL DEFAULT 19 CHECK(reminder_hour >= 0 AND reminder_hour <= 23),
  timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
  last_reminder_sent_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email_reminders ON users(email_reminders_enabled);

-- Decks
CREATE TABLE IF NOT EXISTS decks (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  topic VARCHAR(255) NULL,
  description TEXT NULL,
  color VARCHAR(50) NULL,
  deck_type TEXT NOT NULL CHECK(deck_type IN ('language', 'knowledge')) DEFAULT 'knowledge',
  source_lang VARCHAR(16) NULL,
  target_lang VARCHAR(16) NULL,
  level VARCHAR(32) NULL,
  tags TEXT[] NOT NULL DEFAULT '{}'::text[],
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_decks_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
);

-- Cards
CREATE TABLE IF NOT EXISTS cards (
  id SERIAL PRIMARY KEY,
  deck_id INT NOT NULL,
  front TEXT NOT NULL,
  back TEXT NOT NULL,
  card_type TEXT NOT NULL CHECK(card_type IN ('basic', 'vocabulary', 'cloze', 'concept')) DEFAULT 'basic',
  hint TEXT NULL,
  explanation TEXT NULL,
  image_url TEXT NULL,
  audio_url TEXT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  difficulty TEXT CHECK(difficulty IN ('easy', 'medium', 'hard')) DEFAULT 'medium',
  repetitions INT NOT NULL DEFAULT 0,
  ease_factor DECIMAL(3,2) NOT NULL DEFAULT 2.5,
  interval_days DOUBLE PRECISION NOT NULL DEFAULT 0,
  lapses INT NOT NULL DEFAULT 0,
  state TEXT NOT NULL CHECK(state IN ('new', 'learning', 'review', 'relearning')) DEFAULT 'new',
  last_reviewed_at TIMESTAMP NULL,
  next_review TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cards_deck
    FOREIGN KEY (deck_id) REFERENCES decks(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
);

-- Review Logs
CREATE TABLE IF NOT EXISTS review_logs (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  card_id INT NOT NULL,
  deck_id INT NOT NULL,
  rating TEXT NOT NULL CHECK(rating IN ('again', 'hard', 'good', 'easy')),
  interval_days DOUBLE PRECISION NOT NULL DEFAULT 0,
  ease_factor DECIMAL(4,2) NOT NULL DEFAULT 2.5,
  response_time_ms INT NULL,
  reviewed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_review_logs_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_review_logs_card
    FOREIGN KEY (card_id) REFERENCES cards(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_review_logs_deck
    FOREIGN KEY (deck_id) REFERENCES decks(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
);

-- Study Sessions
CREATE TABLE IF NOT EXISTS study_sessions (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  deck_id INT NOT NULL,
  correct_answers INT NOT NULL DEFAULT 0,
  total_cards INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sessions_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_sessions_deck
    FOREIGN KEY (deck_id) REFERENCES decks(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_decks_user_id ON decks(user_id);
CREATE INDEX IF NOT EXISTS idx_decks_deck_type ON decks(deck_type);
CREATE INDEX IF NOT EXISTS idx_cards_deck_id ON cards(deck_id);
CREATE INDEX IF NOT EXISTS idx_cards_card_type ON cards(card_type);
CREATE INDEX IF NOT EXISTS idx_cards_next_review ON cards(next_review);
CREATE INDEX IF NOT EXISTS idx_review_logs_user_reviewed_at ON review_logs(user_id, reviewed_at);
CREATE INDEX IF NOT EXISTS idx_review_logs_card_id ON review_logs(card_id);
CREATE INDEX IF NOT EXISTS idx_review_logs_deck_id ON review_logs(deck_id);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_deck ON study_sessions(user_id, deck_id);

-- Refresh tokens (auth): only the SHA-256 hash of the token is stored.
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  family_id UUID NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  revoked_at TIMESTAMP NULL,
  replaced_by_hash TEXT NULL,
  user_agent TEXT NULL,
  ip TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family_id ON refresh_tokens(family_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens(expires_at);

-- Learning Paths (Phase 3)
CREATE TABLE IF NOT EXISTS learning_paths (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  title VARCHAR(255) NOT NULL,
  goal TEXT NOT NULL,
  track TEXT NOT NULL CHECK(track IN ('language', 'knowledge')) DEFAULT 'knowledge',
  source_lang VARCHAR(16) NULL,
  target_lang VARCHAR(16) NULL,
  level VARCHAR(32) NULL,
  overview TEXT NULL,
  modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_learning_paths_user_id ON learning_paths(user_id, created_at);

-- AI Usage Logs (Phase 3)
CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  action TEXT NOT NULL,
  model VARCHAR(120) NULL,
  prompt_tokens INT NULL,
  completion_tokens INT NULL,
  duration_ms INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_user_created ON ai_usage_logs(user_id, created_at);

-- Email Verification & Password Reset Tokens (Milestone 1)
CREATE TABLE IF NOT EXISTS verification_tokens (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK(type IN ('verify_email', 'reset_password')),
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_verification_tokens_user_type ON verification_tokens(user_id, type);
CREATE INDEX IF NOT EXISTS idx_verification_tokens_expires ON verification_tokens(expires_at);

-- OAuth Accounts (Milestone 1)
CREATE TABLE IF NOT EXISTS oauth_accounts (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  provider TEXT NOT NULL CHECK(provider IN ('google')),
  provider_account_id TEXT NOT NULL,
  provider_email VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_oauth_provider_account ON oauth_accounts(provider, provider_account_id);
CREATE INDEX IF NOT EXISTS idx_oauth_accounts_user_id ON oauth_accounts(user_id);
