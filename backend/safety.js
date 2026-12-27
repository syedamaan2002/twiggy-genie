function normalizeAllergen(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "")
    .replace(/s$/, "");
}
function validateDishSafety(user, dish) {
  const diet = user.diet.trim().toLowerCase();
  const vegType = dish.vegType.trim().toLowerCase();

  // Enforce dietary preferences
  if (diet === "veg" && vegType !== "veg") {
    return "This dish does not meet your vegetarian preference";
  }

  if (
    diet === "jain" &&
    (vegType !== "veg" || !dish.jainFriendly)
  ) {
    return "This dish does not meet your Jain preference";
  }

  if (
    diet === "eggetarian" &&
    !["veg", "egg", "eggetarian"].includes(vegType)
  ) {
    return "This dish does not meet your eggetarian preference";
  }

  // Compare allergens consistently
  const userAllergens = (user.allergens || [])
    .map(normalizeAllergen);

  const dishAllergens = (dish.allergens || [])
    .map(normalizeAllergen);

  const conflict = userAllergens.find(
    allergen => dishAllergens.includes(allergen)
  );

  if (conflict) {
    return `Allergen conflict: this dish contains ${conflict}`;
  }

  return null;
}
module.exports = {
    validateDishSafety
};