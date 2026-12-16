import express from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import { getApiRouteDefinitions } from "./apiRouteRegistry.js";
import type { ApiRouteDefinition } from "./apiRouteTypes.js";
import { sendError } from "../lib/http.js";
import { resolveSeoPage } from "../lib/seoPages.js";
import { countPublicDocumentLoad, isPublicDocumentLoad } from "../modules/siteVisits/publicVisitTotals.js";
import { buildManifestPageCspHeaderValue, manifestPageFileName } from "./publicPages.js";

const manifestPageCspHeader = buildManifestPageCspHeaderValue();

function registerExpressRoute(app: express.Express, route: ApiRouteDefinition): void {
  switch (route.method) {
    case "GET":
      app.get(route.url, ...route.handlers);
      return;
    case "POST":
      app.post(route.url, ...route.handlers);
      return;
    case "PUT":
      app.put(route.url, ...route.handlers);
      return;
    case "PATCH":
      app.patch(route.url, ...route.handlers);
      return;
    case "DELETE":
      app.delete(route.url, ...route.handlers);
      return;
  }
}

export function registerApiRoutes(app: express.Express, uploadsPath: string): void {
  for (const route of getApiRouteDefinitions()) {
    registerExpressRoute(app, route);
  }

  app.use("/uploads", express.static(uploadsPath));
}

export function registerApiNotFoundRoute(app: express.Express): void {
  app.use("/api", (_req, res) => {
    sendError(res, 404, {
      code: "API_ROUTE_NOT_FOUND",
      message: "Ruta API inexistenta.",
    });
  });
}

export function registerClientSpaFallback(app: express.Express, clientDistPath: string): void {
  if (!existsSync(clientDistPath)) {
    return;
  }

  app.get("/index.html", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.redirect(301, "/");
  });

  // Express also serves the home page directly through express.static.
  app.use((req, res, next) => {
    if (isPublicDocumentLoad(req.method, resolveSeoPage(req.path), req.headers)) {
      res.once("finish", () => {
        if (res.statusCode === 200) { void countPublicDocumentLoad(); }
      });
    }
    next();
  });

  app.use(
    express.static(clientDistPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(`${path.sep}${manifestPageFileName}`)) {
          res.setHeader("Cache-Control", "no-store");
          res.setHeader("Content-Security-Policy", manifestPageCspHeader);
          return;
        }

        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "no-store");
          return;
        }

        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          return;
        }

        res.setHeader("Cache-Control", "public, max-age=3600");
      },
    })
  );

  // Static misses must not be interpreted as client-side application routes.
  app.get(["/assets", "/assets/*"], (_req, res) => {
    res.status(404).type("text/plain").send("Not found");
  });

  app.get("*", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.sendFile(path.join(clientDistPath, "index.html"));
  });
}
