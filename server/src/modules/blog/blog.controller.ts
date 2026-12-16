import type { Request, RequestHandler, Response } from "express";
import { z } from "zod";
import { publicAdminEmail } from "../../lib/adminPublicAccess.js";
import { readAuthUser } from "../../lib/authMiddleware.js";
import { query, withTransaction } from "../../lib/db.js";
import { AppError } from "../../lib/errors.js";
import { sendSuccess } from "../../lib/http.js";
import { createRateLimiter } from "../../lib/rateLimit.js";
import { readClientIp } from "../auth/requestContext.js";

export const blogWriteLimit = createRateLimiter({
  scope: "blog-publication",
  windowMs: 5 * 60 * 1000,
  max: 30,
  errorCode: "AUTH_RATE_LIMITED",
  errorMessage: "Prea multe publicări. Încearcă din nou în câteva minute.",
  keyGenerator: readClientIp,
});

const field = (max: number) => z.string().trim().min(1).max(max).refine(value => !value.includes("\0"));
const postSchema = z.object({ title: field(180), body: field(20000) }).strict();
const commentSchema = z.object({ body: field(2000) }).strict();
const pageSize = 12;

function id(value: unknown): string {
  if (typeof value !== "string" || !/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n) {
    throw new AppError(400, "BAD_REQUEST", "Identificator invalid.");
  }
  return value;
}

function cursor(req: Request) {
  return req.query.before === undefined ? null : id(req.query.before);
}

function page<T extends { id: string }>(rows: T[]) {
  const items = rows.slice(0, pageSize);
  return { items, next: rows.length > pageSize ? items[pageSize - 1]?.id : null };
}

function actorId(res: Response) {
  const actor = readAuthUser(res);
  if (!actor) {throw new AppError(401, "AUTH_UNAUTHORIZED", "Autentifică-te pentru a publica.");}
  if (actor.email === publicAdminEmail) {
    throw new AppError(403, "AUTH_FORBIDDEN", "Publicarea necesită un cont personal.");
  }
  return actor.id;
}

function endpoint(run: (req: Request, res: Response) => Promise<unknown>, status = 200): RequestHandler {
  return async (req, res, next) => {
    try {
      sendSuccess(res, await run(req, res), { status });
    } catch (error) {
      next(error);
    }
  };
}

export const myBlogAuthor = endpoint(async (_req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const result = await query("SELECT alias FROM blog_authors WHERE user_id = $1", [actorId(res)]);
  return { alias: result.rows[0]?.alias ?? null };
});

// Public responses omit the account ID and all personal profile fields.
const postColumns = `p.id, p.title, a.alias, p.created_at AS "createdAt",
  (SELECT count(*)::int FROM blog_comments WHERE post_id = p.id) AS "commentCount"`;

export const listBlogPosts = endpoint(async (req) => {
  const result = await query<{ id: string }>(
    `SELECT ${postColumns}, left(p.body, 240) AS excerpt, length(p.body) > 240 AS truncated
       FROM blog_posts p JOIN blog_authors a ON a.user_id = p.author_id
      WHERE ($1::bigint IS NULL OR p.id < $1) ORDER BY p.id DESC LIMIT $2`,
    [cursor(req), pageSize + 1]
  );
  return page(result.rows);
});

function missingPost() {
  return new AppError(404, "NOT_FOUND", "Articolul nu a fost găsit.");
}

export const readBlogPost = endpoint(async (req) => {
  const postId = id(req.params.id);
  const post = await query(
    `SELECT ${postColumns}, p.body FROM blog_posts p
       JOIN blog_authors a ON a.user_id = p.author_id WHERE p.id = $1`, [postId]
  );
  if (!post.rows[0]) {throw missingPost();}
  const comments = await query<{ id: string }>(
    `SELECT c.id, a.alias, c.body, c.created_at AS "createdAt"
       FROM blog_comments c JOIN blog_authors a ON a.user_id = c.author_id
      WHERE c.post_id = $1 AND ($2::bigint IS NULL OR c.id < $2) ORDER BY c.id DESC LIMIT $3`,
    [postId, cursor(req), pageSize + 1]
  );
  return { post: post.rows[0], comments: page(comments.rows) };
});

const ensureAlias = "INSERT INTO blog_authors (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING";

export const createBlogPost = endpoint(async (req, res) => {
  const userId = actorId(res);
  const input = postSchema.safeParse(req.body);
  if (!input.success) {
    throw new AppError(400, "PAYLOAD_INVALID", "Completează titlul (maximum 180 de caractere) și articolul (maximum 20.000).");
  }
  return withTransaction(async client => {
    await client.query(ensureAlias, [userId]);
    const result = await client.query(
      "INSERT INTO blog_posts (author_id, title, body) VALUES ($1, $2, $3) RETURNING id",
      [userId, input.data.title, input.data.body]
    );
    return result.rows[0];
  });
}, 201);

export const createBlogComment = endpoint(async (req, res) => {
  const userId = actorId(res);
  const postId = id(req.params.id);
  const input = commentSchema.safeParse(req.body);
  if (!input.success) {
    throw new AppError(400, "PAYLOAD_INVALID", "Scrie un comentariu de cel mult 2.000 de caractere.");
  }
  return withTransaction(async client => {
    await client.query(ensureAlias, [userId]);
    const result = await client.query(
      `INSERT INTO blog_comments (post_id, author_id, body)
       SELECT id, $2, $3 FROM blog_posts WHERE id = $1 RETURNING id`,
      [postId, userId, input.data.body]
    );
    if (!result.rowCount) {throw missingPost();}
    return result.rows[0];
  });
}, 201);

export const deleteBlogPost = endpoint(async (req, res) => {
  const result = await query("DELETE FROM blog_posts WHERE id = $1 AND author_id = $2",
    [id(req.params.id), actorId(res)]);
  if (!result.rowCount) {throw missingPost();}
  return { deleted: true };
});

export const deleteBlogComment = endpoint(async (req, res) => {
  const result = await query("DELETE FROM blog_comments WHERE id = $1 AND post_id = $2 AND author_id = $3",
    [id(req.params.commentId), id(req.params.id), actorId(res)]);
  if (!result.rowCount) {throw new AppError(404, "NOT_FOUND", "Comentariul nu a fost găsit.");}
  return { deleted: true };
});
