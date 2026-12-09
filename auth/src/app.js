import "dotenv/config";
import express from "express";
import morgan from "morgan";
import passport from "passport";
import session from "express-session";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import cookies from "cookie-parser";

import authRoutes from "./routes/auth.routes.js";

const app = express();

app.set("trust proxy", 1);

app.use(morgan("dev"));
app.use(express.json());
app.use(cookies());

app.use(
  session({
    name: "oauth_session",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE === "true",
      sameSite: "lax",
      maxAge: 10 * 60 * 1000,
    },
  }),
);

app.use(passport.initialize());

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
      state: true,
    },
    (accessToken, refreshToken, profile, done) => {
      return done(null, profile);
    },
  ),
);

app.get("/_status/healthz", (req, res) => {
  res.status(200).json({
    status: "ok",
  });
});

app.get("/_status/readyz", (req, res) => {
  res.status(200).json({
    status: "ready",
  });
});

app.use("/api/auth", authRoutes);

export default app;
