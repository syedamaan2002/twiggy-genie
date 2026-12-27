const express = require("express");
const auth = require("../middleware/auth");
const { validateDishSafety } = require("../safety");

module.exports = (pool) => {
  const router = express.Router();

  router.use(auth);

  // Get the logged-in user's cart
  router.get("/", async (req, res) => {
    try {
      const cart = await pool.query(
        `SELECT * FROM "Cart"
         WHERE "userId" = $1
         ORDER BY "id" DESC LIMIT 1`,
        [req.userId]
      );

      if (!cart.rows.length) {
        return res.json({ items: [], total: 0 });
      }

      const items = await pool.query(
        `SELECT ci."id", ci."dishId", d."name",
                d."price", ci."quantity",
                d."price" * ci."quantity" AS subtotal
         FROM "CartItem" ci
         JOIN "Dish" d ON d."id" = ci."dishId"
         WHERE ci."cartId" = $1`,
        [cart.rows[0].id]
      );

      const total = items.rows.reduce(
        (sum, item) => sum + item.subtotal, 0
      );

      res.json({
        cartId: cart.rows[0].id,
        restaurantId: cart.rows[0].restaurantId,
        items: items.rows,
        total
      });
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ error: "Unable to fetch cart" });
    }
  });

  // Add a dish to the cart
  router.post("/add", async (req, res) => {
    const { dishId, quantity = 1 } = req.body;

    if (!dishId || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return res.status(400).json({
        error: "Invalid dish ID or quantity"
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const dish = await client.query(
        `SELECT d.*, r."isOpen"
         FROM "Dish" d
         JOIN "Restaurant" r ON r."id" = d."restaurantId"
         WHERE d."id" = $1`,
        [dishId]
      );

      if (!dish.rows.length || !dish.rows[0].isOpen) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          error: "Dish unavailable"
        });
      }

      // Lock the user row to prevent concurrent cart creation
    const user = await client.query(
  `SELECT "id", "diet", "allergens", "budget"
   FROM "User"
   WHERE "id" = $1 FOR UPDATE`,
  [req.userId]
);

// Enforce dietary and allergen safety
const safetyError = validateDishSafety(
  user.rows[0],
  dish.rows[0]
);

if (safetyError) {
  await client.query("ROLLBACK");

  return res.status(400).json({
    error: safetyError
  });
}

      const existing = await client.query(
        `SELECT * FROM "Cart"
         WHERE "userId" = $1
         ORDER BY "id" DESC LIMIT 1`,
        [req.userId]
      );

      let cart;

      if (existing.rows.length) {
        cart = existing.rows[0];

        if (cart.restaurantId !== dish.rows[0].restaurantId) {
  const items = await client.query(
    `SELECT 1 FROM "CartItem" WHERE "cartId" = $1 LIMIT 1`,
    [cart.id]
  );

  if (items.rows.length > 0) {
    await client.query("ROLLBACK");
    return res.status(409).json({
      error: "Your cart contains items from another restaurant."
    });
  }

  const updatedCart = await client.query(
    `UPDATE "Cart"
     SET "restaurantId" = $1
     WHERE "id" = $2
     RETURNING *`,
    [dish.rows[0].restaurantId, cart.id]
  );

  cart = updatedCart.rows[0];
}
      } else {
        const created = await client.query(
          `INSERT INTO "Cart" ("userId", "restaurantId")
           VALUES ($1, $2) RETURNING *`,
          [req.userId, dish.rows[0].restaurantId]
        );

        cart = created.rows[0];
      }

      await client.query(
        `INSERT INTO "CartItem" ("cartId", "dishId", "quantity")
         VALUES ($1, $2, $3)
         ON CONFLICT ("cartId", "dishId")
         DO UPDATE SET "quantity" = "CartItem"."quantity" + EXCLUDED."quantity"`,
        [cart.id, dishId, quantity]
      );

      await client.query("COMMIT");

      res.json({
        message: "Dish added to cart",
        cartId: cart.id
      });
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(error.message);
      res.status(500).json({ error: "Unable to add dish" });
    } finally {
      client.release();
    }
  });

    // Update dish quantity
  router.patch("/item/:dishId", async (req, res) => {
    const { quantity } = req.body;

    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 20) {
      return res.status(400).json({
        error: "Quantity must be between 0 and 20"
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const cart = await client.query(
        `SELECT "id" FROM "Cart"
         WHERE "userId" = $1
         ORDER BY "id" DESC LIMIT 1`,
        [req.userId]
      );

      if (!cart.rows.length) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Cart not found" });
      }

      const cartId = cart.rows[0].id;

      let result;

      if (quantity === 0) {
        result = await client.query(
          `DELETE FROM "CartItem"
           WHERE "cartId" = $1 AND "dishId" = $2
           RETURNING "id"`,
          [cartId, req.params.dishId]
        );
      } else {
        result = await client.query(
          `UPDATE "CartItem"
           SET "quantity" = $1
           WHERE "cartId" = $2 AND "dishId" = $3
           RETURNING "id"`,
          [quantity, cartId, req.params.dishId]
        );
      }

      if (!result.rows.length) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Dish not in cart" });
      }

      await client.query("COMMIT");

      res.json({
        message: quantity === 0 ? "Dish removed" : "Quantity updated"
      });
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(error.message);
      res.status(500).json({ error: "Unable to update cart" });
        } finally {
      client.release();
    }
  });
// Confirm the current cart before placing an order
router.post("/confirm", async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Prevent simultaneous cart changes
    await client.query(
      'SELECT "id" FROM "User" WHERE "id" = $1 FOR UPDATE',
      [req.userId]
    );

    // Get the user's latest cart
    const cartResult = await client.query(
      `SELECT * FROM "Cart"
       WHERE "userId" = $1
       ORDER BY "createdAt" DESC, "id" DESC
       LIMIT 1`,
      [req.userId]
    );

    if (!cartResult.rows.length) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: "Cart is empty"
      });
    }

    const cart = cartResult.rows[0];

    // Get cart items and current prices
    const itemsResult = await client.query(
      `SELECT d."id", d."name", d."price", ci."quantity"
       FROM "CartItem" ci
       JOIN "Dish" d ON d."id" = ci."dishId"
       WHERE ci."cartId" = $1
       ORDER BY d."id"`,
      [cart.id]
    );

    const items = itemsResult.rows;

    if (!items.length) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: "Cart is empty"
      });
    }
    // Recheck dietary and allergen safety before confirmation
const userResult = await client.query(
  `SELECT "diet", "allergens", "budget"
   FROM "User"
   WHERE "id" = $1`,
  [req.userId]
);

if (!userResult.rows.length) {
  await client.query("ROLLBACK");
  return res.status(401).json({
    error: "User not found"
  });
}

const safetyItems = await client.query(
  `SELECT d."name", d."vegType",
          d."jainFriendly", d."allergens"
   FROM "CartItem" ci
   JOIN "Dish" d ON d."id" = ci."dishId"
   WHERE ci."cartId" = $1`,
  [cart.id]
);

for (const dish of safetyItems.rows) {
  const safetyError = validateDishSafety(
    userResult.rows[0],
    dish
  );

  if (safetyError) {
    await client.query("ROLLBACK");

    return res.status(400).json({
      error: `${dish.name}: ${safetyError}`
    });
  }
}

    const total = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    // Create a fingerprint of the exact cart contents
    const crypto = require("crypto");

    const cartHash = crypto
      .createHash("sha256")
      .update(JSON.stringify(items))
      .digest("hex");

    const confirmationId = crypto.randomUUID();

    const expiresAt = new Date(
      Date.now() + 10 * 60 * 1000
    );

    // Save the confirmation
    await client.query(
      `INSERT INTO "Confirmation"
       ("id", "userId", "cartId", "cartHash", "expiresAt")
       VALUES ($1, $2, $3, $4, $5)`,
      [
        confirmationId,
        req.userId,
        cart.id,
        cartHash,
        expiresAt
      ]
    );

    await client.query("COMMIT");

    res.json({
      message: "Please confirm your order",
      confirmationId,
      restaurantId: cart.restaurantId,
      items,
      total,
      currency: "INR",
      expiresAt
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error.message);

    res.status(500).json({
      error: "Unable to confirm cart"
    });
  } finally {
    client.release();
  }
});
  return router;
};