const express = require("express");
const crypto = require("crypto");
const auth = require("../middleware/auth");
const { validateDishSafety } = require("../safety");

module.exports = (pool) => {
  const router = express.Router();

  router.use(auth);

  router.post("/", async (req, res) => {
    const { confirmationId, highValueConfirmed } = req.body;
    console.log("User ID:", req.userId);
console.log("Confirmation ID received:", Boolean(confirmationId));

    if (!confirmationId) {
      return res.status(400).json({
        error: "Order confirmation is required"
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      // Lock the user to prevent simultaneous checkout
     // Lock the user and retrieve dietary restrictions
const userResult = await client.query(
  `SELECT id, diet, allergens, budget
   FROM "User"
   WHERE id = $1
   FOR UPDATE`,
  [req.userId]
);

// Find and lock the confirmation
const confirmationResult = await client.query(
  `SELECT *
   FROM "Confirmation"
   WHERE id = $1 AND "userId" = $2
   FOR UPDATE`,
  [confirmationId, req.userId]
);

      if (!confirmationResult.rows.length) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          error: "Invalid confirmation"
        });
      }

      const confirmation = confirmationResult.rows[0];

      if (confirmation.used) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          error: "Confirmation already used"
        });
      }

      if (new Date(confirmation.expiresAt) <= new Date()) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          error: "Confirmation expired"
        });
      }

      // Find the latest cart
      const cartResult = await client.query(
        `SELECT * FROM "Cart"
         WHERE "userId" = $1
         ORDER BY "createdAt" DESC, "id" DESC
         LIMIT 1`,
        [req.userId]
      );

      if (
        !cartResult.rows.length ||
        cartResult.rows[0].id !== confirmation.cartId
      ) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          error: "Cart changed. Confirm again."
        });
      }

      const cart = cartResult.rows[0];

      // Lock and read the current cart items
      const itemsResult = await client.query(
        `SELECT d."id", d."name", d."price", ci."quantity"
         FROM "CartItem" ci
         JOIN "Dish" d ON d."id" = ci."dishId"
         WHERE ci."cartId" = $1
         ORDER BY d."id"
         FOR UPDATE OF ci`,
        [cart.id]
      );

      const items = itemsResult.rows;

      if (!items.length) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          error: "Cart is empty"
        });
      }
      // Recheck dietary and allergen safety before checkout
const user = userResult.rows[0];

const safetyItems = await client.query(
  `SELECT
     d."name",
     d."vegType",
     d."jainFriendly",
     d."allergens"
   FROM "CartItem" ci
   JOIN "Dish" d ON d."id" = ci."dishId"
   WHERE ci."cartId" = $1`,
  [cart.id]
);

for (const dish of safetyItems.rows) {
  const safetyError = validateDishSafety(user, dish);

  if (safetyError) {
    await client.query("ROLLBACK");

    return res.status(400).json({
      error: safetyError
    });
  }
}

      // Recalculate the fingerprint
      const cartHash = crypto
        .createHash("sha256")
        .update(JSON.stringify(items))
        .digest("hex");

      if (cartHash !== confirmation.cartHash) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          error: "Cart changed. Confirm again."
        });
      }

      const total = items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );
      // Require additional confirmation for orders above ₹2,000
if (total > 2000 && highValueConfirmed !== true) {
  await client.query("ROLLBACK");

  return res.status(400).json({
    error: "Orders above ₹2,000 require explicit confirmation",
    requiresHighValueConfirmation: true,
    total,
    currency: "INR"
  });
}

      const orderId = crypto.randomUUID();

      // Create the order
      await client.query(
        `INSERT INTO "Order"
         ("id", "userId", "restaurantId", "total")
         VALUES ($1, $2, $3, $4)`,
        [
          orderId,
          req.userId,
          cart.restaurantId,
          total
        ]
      );

      // Save the order items
      for (const item of items) {
        await client.query(
          `INSERT INTO "OrderItem"
           ("orderId", "dishId", "quantity", "price")
           VALUES ($1, $2, $3, $4)`,
          [
            orderId,
            item.id,
            item.quantity,
            item.price
          ]
        );
      }

      // Prevent reuse of confirmation
      await client.query(
        `UPDATE "Confirmation"
         SET "used" = true
         WHERE "id" = $1`,
        [confirmationId]
      );

      // Clear the cart after successful checkout
      await client.query(
        `DELETE FROM "CartItem"
         WHERE "cartId" = $1`,
        [cart.id]
      );

      await client.query("COMMIT");

      res.status(201).json({
        message: "Order placed successfully",
        orderId,
        status: "PLACED",
        restaurantId: cart.restaurantId,
        items,
        total,
        currency: "INR"
      });

    } catch (error) {
      await client.query("ROLLBACK");
      console.error(error.message);

      res.status(500).json({
        error: "Unable to place order"
      });
    } finally {
      client.release();
    }
  });
  // Get order history
  router.get("/", async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
          o."id",
          o."restaurantId",
          o."status",
          o."total",
          o."createdAt",
          COALESCE(items.items, '[]'::jsonb) AS items
         FROM "Order" o
         LEFT JOIN LATERAL (
           SELECT jsonb_agg(
             jsonb_build_object(
               'dishId', oi."dishId",
               'name', d."name",
               'quantity', oi."quantity",
               'price', oi."price"
             ) ORDER BY oi."id"
           ) AS items
           FROM "OrderItem" oi
           LEFT JOIN "Dish" d ON d."id" = oi."dishId"
           WHERE oi."orderId" = o."id"
         ) items ON true
         WHERE o."userId" = $1
         ORDER BY o."createdAt" DESC, o."id" DESC`,
        [req.userId]
      );

      res.json({
        orders: result.rows
      });

    } catch (error) {
      console.error(error.message);

      res.status(500).json({
        error: "Unable to fetch order history"
      });
    }
  });
  // Track a specific order
router.get("/:orderId", async (req, res) => {
  try {
    const { orderId } = req.params;

    const result = await pool.query(
      `SELECT
        o."id" AS "orderId",
        o."restaurantId",
        o."status",
        o."total",
        o."createdAt",
        COALESCE(items.items, '[]'::jsonb) AS items
       FROM "Order" o
       LEFT JOIN LATERAL (
         SELECT jsonb_agg(
           jsonb_build_object(
             'dishId', oi."dishId",
             'name', d."name",
             'quantity', oi."quantity",
             'price', oi."price"
           ) ORDER BY oi."id"
         ) AS items
         FROM "OrderItem" oi
         LEFT JOIN "Dish" d ON d."id" = oi."dishId"
         WHERE oi."orderId" = o."id"
       ) items ON true
       WHERE o."id" = $1
         AND o."userId" = $2`,
      [orderId, req.userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        error: "Order not found"
      });
    }

    res.json(result.rows[0]);

  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      error: "Unable to track order"
    });
  }
});
// Cancel an order
router.patch("/:orderId/cancel", async (req, res) => {
  try {
    const { orderId } = req.params;

    const result = await pool.query(
      `UPDATE "Order"
       SET "status" = 'CANCELLED'
       WHERE "id" = $1
         AND "userId" = $2
         AND "status" = 'PLACED'
       RETURNING "id", "status", "total"`,
      [orderId, req.userId]
    );

    if (result.rows.length > 0) {
      return res.json({
        message: "Order cancelled successfully",
        orderId: result.rows[0].id,
        status: result.rows[0].status,
        total: result.rows[0].total
      });
    }

    const existingOrder = await pool.query(
      `SELECT "status"
       FROM "Order"
       WHERE "id" = $1 AND "userId" = $2`,
      [orderId, req.userId]
    );

    if (!existingOrder.rows.length) {
      return res.status(404).json({
        error: "Order not found"
      });
    }

    return res.status(409).json({
      error: "Only placed orders can be cancelled",
      status: existingOrder.rows[0].status
    });

  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      error: "Unable to cancel order"
    });
  }
});
  return router;
};