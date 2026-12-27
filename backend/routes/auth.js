const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

module.exports = (pool) => {
  const router = express.Router();

  // Register
  router.post("/register", async (req, res) => {
    try {
      const {
        name, email, password, city,
        diet = "veg", allergens = []
      } = req.body;

      if (
        !name || !email || !password || !city ||
        password.length < 8 || !Array.isArray(allergens)
      ) {
        return res.status(400).json({
          error: "Provide name, email, city and a password of at least 8 characters."
        });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const hashedPassword = await bcrypt.hash(password, 12);

      const result = await pool.query(
        `INSERT INTO "User"
         ("name", "email", "password", "city", "diet", "allergens")
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING "id", "name", "email", "city", "diet", "allergens", "budget"`,
        [name, normalizedEmail, hashedPassword, city, diet, allergens]
      );

      res.status(201).json({
        message: "Registration successful",
        user: result.rows[0]
      });
    } catch (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          error: "Email already registered"
        });
      }

      console.error(error.message);
      res.status(500).json({ error: "Registration failed" });
    }
  });

  // Login
  router.post("/login", async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({
          error: "Email and password are required"
        });
      }

      const result = await pool.query(
        `SELECT "id", "name", "email", "password"
         FROM "User" WHERE "email" = $1`,
        [email.trim().toLowerCase()]
      );

      const user = result.rows[0];

      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({
          error: "Invalid email or password"
        });
      }

      const token = jwt.sign(
        { userId: user.id },
        process.env.JWT_SECRET,
        { expiresIn: "24h" }
      );

      res.json({
        message: "Login successful",
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email
        }
      });
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ error: "Login failed" });
    }
  });

  return router;
};