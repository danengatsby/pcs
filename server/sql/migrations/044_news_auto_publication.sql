ALTER TABLE news
  ADD COLUMN IF NOT EXISTS auto_published_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_news_auto_publication
  ON news (published_at DESC, id DESC)
  WHERE is_demo = FALSE AND auto_published_at IS NOT NULL AND status = 'published';
