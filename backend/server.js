require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const genieRoutes = require("./routes/genie");

const app = express();
const PORT = process.env.PORT || 3000;
const evalRoutes = require("./routes/eval");
const startOrderSimulator = require("./orderSimulator");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.use(cors());
app.use(express.json());
app.use("/api/auth", require("./routes/auth")(pool));
app.use("/api/restaurants", require("./routes/restaurants")(pool));
app.use("/api/cart", require("./routes/cart")(pool));
app.use("/api/orders", require("./routes/orders")(pool));
app.use("/api/eval", evalRoutes(pool));
app.use("/api/genie", genieRoutes(pool));
app.get("/", (req, res) => {
  res.json({
    message: "Twiggy Genie API is running!",
  });
});

app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      status: "healthy",
      database: "connected",
    });
  } catch (error) {
    console.error(error.message);

    res.status(503).json({
      status: "unhealthy",
      database: "disconnected",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Twiggy Genie running on port ${PORT}`);
  startOrderSimulator(pool);
});