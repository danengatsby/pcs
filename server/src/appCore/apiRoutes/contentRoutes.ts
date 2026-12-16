import type { ApiRouteDefinition } from "../apiRouteTypes.js";
import { requireAdminCapability, requireAuth } from "../../lib/authMiddleware.js";
import {
  createAdminNews,
  deleteAdminNews,
  getAdminNewsById,
  listAdminNews,
  updateAdminNews,
} from "../../modules/news/handlers/admin/index.js";
import { deleteMediaAsset, listMediaLibrary, uploadMedia } from "../../modules/news/handlers/media/index.js";

import {
  blogWriteLimit, createBlogComment, createBlogPost, deleteBlogComment,
  deleteBlogPost, listBlogPosts, myBlogAuthor, readBlogPost,
} from "../../modules/blog/blog.controller.js";

const newsReadGuard = requireAdminCapability("content.read");
const newsWriteGuard = requireAdminCapability("content.write");

export const contentRoutes: ApiRouteDefinition[] = [
  { method: "GET", url: "/api/blog", handlers: [listBlogPosts] },
  { method: "GET", url: "/api/blog/me/author", handlers: [requireAuth, myBlogAuthor] },
  { method: "GET", url: "/api/blog/:id", handlers: [readBlogPost] },
  { method: "POST", url: "/api/blog", handlers: [requireAuth, blogWriteLimit, createBlogPost] },
  { method: "POST", url: "/api/blog/:id/comments", handlers: [requireAuth, blogWriteLimit, createBlogComment] },
  { method: "DELETE", url: "/api/blog/:id", handlers: [requireAuth, deleteBlogPost] },
  { method: "DELETE", url: "/api/blog/:id/comments/:commentId", handlers: [requireAuth, deleteBlogComment] },
  { method: "GET", url: "/api/news/admin/list", handlers: [requireAuth, newsReadGuard, listAdminNews] },
  { method: "GET", url: "/api/news/admin/:id", handlers: [requireAuth, newsReadGuard, getAdminNewsById] },
  { method: "POST", url: "/api/news", handlers: [requireAuth, newsWriteGuard, createAdminNews] },
  { method: "PUT", url: "/api/news/:id", handlers: [requireAuth, newsWriteGuard, updateAdminNews] },
  { method: "DELETE", url: "/api/news/:id", handlers: [requireAuth, newsWriteGuard, deleteAdminNews] },
  { method: "GET", url: "/api/news/media/library", handlers: [requireAuth, newsReadGuard, listMediaLibrary] },
  { method: "POST", url: "/api/news/media/upload", handlers: [requireAuth, newsWriteGuard, uploadMedia] },
  { method: "DELETE", url: "/api/news/media/library/:assetId", handlers: [requireAuth, newsWriteGuard, deleteMediaAsset] },
];
