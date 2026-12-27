function startOrderSimulator(pool) {
  console.log("Order simulator started");

  const timer = setInterval(async () => {
    try {
      await pool.query(`
        UPDATE "Order"
        SET status = CASE
          WHEN "createdAt" <= NOW() - INTERVAL '5 minutes'
            THEN 'DELIVERED'
          WHEN "createdAt" <= NOW() - INTERVAL '3 minutes'
            THEN 'OUT_FOR_DELIVERY'
          WHEN "createdAt" <= NOW() - INTERVAL '2 minutes'
            THEN 'PREPARING'
          WHEN "createdAt" <= NOW() - INTERVAL '1 minute'
            THEN 'ACCEPTED'
          ELSE status
        END
        WHERE status IN (
          'PLACED',
          'ACCEPTED',
          'PREPARING',
          'OUT_FOR_DELIVERY'
        )
      `);
    } catch (error) {
      console.error("Order simulator error:", error.message);
    }
  }, 10000);

  timer.unref();

  return timer;
}

module.exports = startOrderSimulator;