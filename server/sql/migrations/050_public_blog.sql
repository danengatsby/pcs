CREATE TABLE blog_authors (
  user_id bigint PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  alias varchar(12) NOT NULL UNIQUE DEFAULT upper(left(replace(gen_random_uuid()::text, '-', ''), 12))
);

CREATE TABLE blog_posts (
  id bigserial PRIMARY KEY,
  author_id bigint NOT NULL REFERENCES blog_authors(user_id) ON DELETE CASCADE,
  title varchar(180) NOT NULL CHECK (length(trim(title)) > 0),
  body text NOT NULL CHECK (length(trim(body)) > 0 AND length(body) <= 20000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE blog_comments (
  id bigserial PRIMARY KEY,
  post_id bigint NOT NULL REFERENCES blog_posts(id) ON DELETE CASCADE,
  author_id bigint NOT NULL REFERENCES blog_authors(user_id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(trim(body)) > 0 AND length(body) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX blog_posts_author ON blog_posts(author_id);
CREATE INDEX blog_comments_author ON blog_comments(author_id);
CREATE INDEX blog_comments_by_post ON blog_comments(post_id, id DESC);
