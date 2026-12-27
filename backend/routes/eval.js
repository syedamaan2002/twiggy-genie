const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");

module.exports = (pool) => {
  const router = express.Router();

  router.post("/token", async (req, res) => {
    try {
      const {
        city = "Bengaluru",
        diet = "veg",
        allergens = [],
        budget = 500
      } = req.body;

      if (!Array.isArray(allergens)) {
        return res.status(400).json({
          error: "Allergens must be an array"
        });
      }

      const email = `eval-${crypto.randomUUID()}@twiggy.test`;
      const password = await bcrypt.hash(
        crypto.randomUUID(),
        12
      );

      const result = await pool.query(
        `INSERT INTO "User"
         ("name", "email", "password", "city", "diet", "allergens", "budget")
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING "id", "name", "email", "city", "diet", "allergens", "budget"`,
        ["Evaluation User", email, password, city, diet, allergens, budget]
      );

      const user = result.rows[0];

      const token = jwt.sign(
        { userId: user.id },
        process.env.JWT_SECRET,
        { expiresIn: "24h" }
      );

      return res.status(201).json({
        token,
        user
      });
    } catch (error) {
      console.error("Evaluation token error:", error.message);

      return res.status(500).json({
        error: "Unable to create evaluation user"
      });
    }
  });

  return router;
};