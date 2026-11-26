CREATE DATABASE IF NOT EXISTS flashcard_app;
-- Postgres doesn't strictly use "USE", connections are database-specific. So omit `USE flashcard_app;`

-- Users
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  avatar VARCHAR(255) NULL,
  streak INT NOT NULL DEFAULT 0,
  last_study_date DATE NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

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
