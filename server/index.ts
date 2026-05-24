import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import rateLimit from "express-rate-limit";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { withRetry } from "./db";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

declare module "express-session" {
  interface SessionData {
    isAdmin?: boolean;
  }
}

app.use(
  express.json({
    limit: "10mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

app.set("trust proxy", 1);

app.use(session({
  secret: process.env.SESSION_SECRET || "default-dev-secret",
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    sameSite: "lax",
  },
}));

// Rate limiters — kaitsevad avalikke lõpp-punkte bottide ja massisestuste eest
app.use("/api/login", rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: "Liiga palju sisselogimiskatseid. Proovi 15 minuti pärast." },
  standardHeaders: true,
  legacyHeaders: false,
}));
app.use("/api/public/submit", rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  message: { error: "Liiga palju päringuid. Proovi 10 minuti pärast." },
  standardHeaders: true,
  legacyHeaders: false,
}));
app.use("/api/public/subscribe", rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { error: "Liiga palju tellimiskatseid." },
  standardHeaders: true,
  legacyHeaders: false,
}));
app.use("/api/public/message", rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { error: "Liiga palju sõnumeid. Proovi hiljem." },
  standardHeaders: true,
  legacyHeaders: false,
}));

app.use((req, res, next) => {
  const path = req.path;

  if (
    !path.startsWith("/api/") ||
    path.startsWith("/api/public/") ||
    path === "/api/login" ||
    path === "/api/auth/status" ||
    path === "/api/logout"
  ) {
    return next();
  }

  if (!req.session.isAdmin) {
    return res.status(401).json({ error: "Sisselogimine vajalik" });
  }

  next();
});

app.use((req, res, next) => {
  const path = req.path;
  if (path === "/liikumine" || path === "/edetabel" || path === "/tulemused" || path.startsWith("/api/public/")) {
    res.removeHeader("X-Frame-Options");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'self' https://*.edu.ee https://poide.edu.ee");
  } else {
    res.setHeader("X-Frame-Options", "DENY");
  }
  next();
});

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const { seedDatabase } = await import("./seed");
  try {
    await withRetry(
      () => seedDatabase(),
      5,
      2000,
    );
  } catch (e) {
    console.error("[startup] Kõik DB ühenduskatsed ebaõnnestusid. Rakendus lõpetatakse.", e);
    process.exit(1);
  }
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
