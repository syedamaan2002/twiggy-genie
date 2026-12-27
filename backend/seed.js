require("dotenv").config();

const { Client } = require("pg");
const restaurants = require("../data/restaurants.json");
const dishes = require("../data/dishes.json");

async function seedDatabase() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    await client.query("BEGIN");

    for (const r of restaurants) {
      await client.query(
        `INSERT INTO "Restaurant"
        ("id", "name", "city", "cuisine", "description",
         "latitude", "longitude", "rating", "openHours",
         "isOpen", "priceBand")
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        ON CONFLICT ("id") DO UPDATE SET
          "name" = EXCLUDED."name",
          "city" = EXCLUDED."city",
          "cuisine" = EXCLUDED."cuisine",
          "description" = EXCLUDED."description",
          "latitude" = EXCLUDED."latitude",
          "longitude" = EXCLUDED."longitude",
          "rating" = EXCLUDED."rating",
          "openHours" = EXCLUDED."openHours",
          "isOpen" = EXCLUDED."isOpen",
          "priceBand" = EXCLUDED."priceBand"`,
        [
          r.id, r.name, r.city, r.cuisine, r.description,
          r.lat, r.lng, r.rating, r.open_hours,
          r.is_open, r.price_band
        ]
      );
    }

    for (const d of dishes) {
      await client.query(
        `INSERT INTO "Dish"
        ("id", "restaurantId", "name", "vegType",
         "jainFriendly", "spiceLevel", "allergens",
         "price", "prepMinutes", "rating")
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT ("id") DO UPDATE SET
          "restaurantId" = EXCLUDED."restaurantId",
          "name" = EXCLUDED."name",
          "vegType" = EXCLUDED."vegType",
          "jainFriendly" = EXCLUDED."jainFriendly",
          "spiceLevel" = EXCLUDED."spiceLevel",
          "allergens" = EXCLUDED."allergens",
          "price" = EXCLUDED."price",
          "prepMinutes" = EXCLUDED."prepMinutes",
          "rating" = EXCLUDED."rating"`,
        [
          d.id, d.restaurant_id, d.name, d.veg_type,
          d.jain_friendly, d.spice_level, d.allergens,
          d.price, d.prep_minutes, d.rating
        ]
      );
    }

    await client.query("COMMIT");

    console.log("Dataset imported successfully!");
    console.log("Restaurants:", restaurants.length);
    console.log("Dishes:", dishes.length);

  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Import failed:", error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

seedDatabase();