const express = require("express");
const askGenie = require("../genieAgent");
const auth = require("../middleware/auth");

module.exports = pool => {
  const router = express.Router();

  router.post("/chat", auth, async (req, res) => {
    const { message } = req.body;
    const authorization = req.headers.authorization;
    const includeMetrics =
      req.get("x-eval-metrics") === "1";

    if (
      typeof message !== "string" ||
      !message.trim()
    ) {
      return res.status(400).json({
        error: "Message is required"
      });
    }

    try {
      const profileResult = await pool.query(
        `SELECT "diet", "allergens"
         FROM "User"
         WHERE "id" = $1`,
        [req.userId]
      );

      if (profileResult.rows.length === 0) {
        return res.status(404).json({
          error: "User profile not found"
        });
      }

      const user = profileResult.rows[0];
      const metrics = {};

      const reply = await askGenie(
        message.trim(),
        authorization.replace(
          /^Bearer\s+/i,
          ""
        ),
        req.userId,
        metrics,
        user
      );

      res.json(
        includeMetrics
          ? { reply, metrics }
          : { reply }
      );

    } catch (error) {
      console.error(
        "Genie error:",
        error.message
      );

      res.status(500).json({
        error: "Unable to process your request"
      });
    }
  });

  return router;
};