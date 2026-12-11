import { Router } from "express";
import User from "../models/user.model.js";
import passport from "passport";
import jwt from "jsonwebtoken";
import { sendAuthNotification } from "../config/mq.js";

const router = Router();

router.get("/google", passport.authenticate("google", {
    session: false,
    scope: ["profile", "email"],
  }),
);

router.get("/google/callback", passport.authenticate("google", {
    session: false,
    failureRedirect: "/?error=authentication_failed",
  }),
  async (req, res) => {
    try {
      const { id, displayName, emails, photos } = req.user;

      const email = emails?.[0]?.value;

      if (!email) {
        return res.redirect("/?error=email_not_found");
      }

      let user = await User.findOne({ googleId: id });

      if (!user) {
        user = await User.create({
          googleId: id,
          email,
          name: displayName || email.split("@")[0],
          avatar: photos?.[0]?.value || "",
        });
      }

      // Send RabbitMQ notification
      await sendAuthNotification({
        userId: user._id,
        action: "google_login",
        timestamp: new Date(),
        email: email,
      });

      const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
        expiresIn: "1h",
      });

      res.cookie("token", token, {
        httpOnly: true,
        secure: process.env.COOKIE_SECURE === "true",
        sameSite: "lax",
        maxAge: 60 * 60 * 1000,
        path: "/",
      });

      return res.redirect("/http://localhost:5173");
    } catch (err) {
      console.error("Google OAuth callback error:", err.message);

      return res.redirect("/?error=authentication_failed");
    }
  },
);

export default router;
