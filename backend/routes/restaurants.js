const express = require("express");

module.exports = (pool) => {
  const router = express.Router();

  // Search restaurants
  router.get("/", async (req, res) => {
  try {
    const { city, cuisine, search, minRating, priceBand } = req.query;

    const rating = minRating ? Number(minRating) : null;
    const band = priceBand ? Number(priceBand) : null;

    if (rating !== null &&
        (!Number.isFinite(rating) || rating < 0 || rating > 5)) {
      return res.status(400).json({
        error: "Minimum rating must be between 0 and 5"
      });
    }

    if (band !== null &&
        (!Number.isInteger(band) || band < 1 || band > 3)) {
      return res.status(400).json({
        error: "Price band must be between 1 and 3"
      });
    }

    const result = await pool.query(
      `SELECT * FROM "Restaurant"
       WHERE ($1::text IS NULL OR LOWER("city") = LOWER($1))
       AND ($2::text IS NULL OR LOWER("cuisine") = LOWER($2))
       AND ($3::text IS NULL OR "name" ILIKE $3)
       AND ($4::numeric IS NULL OR "rating" >= $4)
       AND ($5::integer IS NULL OR "priceBand" <= $5)
       ORDER BY "rating" DESC
       LIMIT 30`,
      [
        city || null,
        cuisine || null,
        search ? `%${search}%` : null,
        rating,
        band
      ]
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      error: "Restaurant search failed"
    });
  }
});

  // Get restaurant menu
  router.get("/:id/menu", async (req, res) => {
    try {
      const restaurant = await pool.query(
        `SELECT * FROM "Restaurant" WHERE "id" = $1`,
        [req.params.id]
      );

      if (!restaurant.rows.length) {
        return res.status(404).json({
          error: "Restaurant not found"
        });
      }

      const dishes = await pool.query(
        `SELECT * FROM "Dish"
         WHERE "restaurantId" = $1
         ORDER BY "name"`,
        [req.params.id]
      );

      res.json({
        restaurant: restaurant.rows[0],
        dishes: dishes.rows
      });
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ error: "Menu fetch failed" });
    }
  });

  return router;
};