const API = "https://twiggy-genie-backend-paaa.onrender.com/api";

const restaurantsDiv = document.getElementById("restaurants");
const message = document.getElementById("message");
const pageTitle = document.getElementById("pageTitle");
const searchInput = document.getElementById("searchInput");
const cityFilter = document.getElementById("cityFilter");

function escapeHTML(value) {
    const element = document.createElement("span");
    element.textContent = value ?? "";
    return element.innerHTML;
}

async function loadRestaurants() {
    document.getElementById("checkoutBtn").hidden = true;
    restaurantsDiv.innerHTML = "";
    pageTitle.textContent = "Explore Restaurants";
    message.textContent = "Loading restaurants...";

    const params = new URLSearchParams();

    if (cityFilter.value) {
        params.set("city", cityFilter.value);
    }

    if (searchInput.value.trim()) {
        params.set("search", searchInput.value.trim());
    }

    try {
        const response = await fetch(
            `${API}/restaurants?${params}`
        );

        if (!response.ok) {
            throw new Error("Unable to load restaurants");
        }

        const restaurants = await response.json();

        message.textContent = restaurants.length
            ? ""
            : "No restaurants found.";

        restaurants.forEach(restaurant => {
            const card = document.createElement("div");
            card.className = "restaurant-card";

            card.innerHTML = `
                <h3>${escapeHTML(restaurant.name)}</h3>
                <p>${escapeHTML(restaurant.cuisine)}</p>
                <p class="rating">
                    ⭐ ${escapeHTML(restaurant.rating)}
                </p>
                <p>${escapeHTML(restaurant.city)}</p>
            `;

            card.addEventListener("click", () => {
                loadMenu(restaurant.id);
            });

            restaurantsDiv.appendChild(card);
        });

    } catch (error) {
        message.textContent = error.message;
    }
}

async function loadMenu(restaurantId) {
    document.getElementById("checkoutBtn").hidden = true;
    restaurantsDiv.innerHTML = "";
    message.textContent = "Loading menu...";

    try {
        const response = await fetch(
            `${API}/restaurants/${encodeURIComponent(restaurantId)}/menu`
        );

        if (!response.ok) {
            throw new Error("Unable to load menu");
        }

        const data = await response.json();

        pageTitle.textContent = data.restaurant.name;
        message.textContent = "";

        const backButton = document.createElement("button");
        backButton.textContent = "Back to restaurants";
        backButton.onclick = loadRestaurants;
        restaurantsDiv.appendChild(backButton);

        data.dishes.forEach(dish => {
            const item = document.createElement("div");
            item.className = "menu-item";

         item.innerHTML = `
    <h3>${escapeHTML(dish.name)}</h3>
    <p>₹${escapeHTML(dish.price)}</p>
    <p>${escapeHTML(dish.vegType)}</p>
    <button class="add-btn">Add to Cart</button>
`;

item.querySelector(".add-btn").onclick = () => {
    addToCart(dish.id);
};

            restaurantsDiv.appendChild(item);
        });

        if (!data.dishes.length) {
            message.textContent = "No dishes available.";
        }

    } catch (error) {
        message.textContent = error.message;
    }
}

document.getElementById("searchBtn")
    .addEventListener("click", loadRestaurants);

searchInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        loadRestaurants();
    }
});

cityFilter.addEventListener("change", loadRestaurants);

loadRestaurants();
const loginBtn = document.getElementById("loginBtn");
const loginModal = document.getElementById("loginModal");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");

let token = localStorage.getItem("token");

function updateLoginButton() {
    loginBtn.textContent = token ? "Logout" : "Login";
}

loginBtn.onclick = () => {
    if (token) {
        localStorage.removeItem("token");
        token = null;
        updateLoginButton();
        updateCartCount();
        
        return;
    }

    loginModal.hidden = false;
};

document.getElementById("closeLogin").onclick = () => {
    loginModal.hidden = true;
};

loginForm.onsubmit = async event => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    try {
        const response = await fetch(`${API}/auth/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Login failed");
        }

        if (!data.token) {
            throw new Error("No token received");
        }

        token = data.token;
        localStorage.setItem("token", token);

        loginModal.hidden = true;
        loginMessage.textContent = "";
        loginForm.reset();
        updateLoginButton();
        await updateCartCount();

    } catch (error) {
        loginMessage.textContent = error.message;
    }
};

updateLoginButton();
async function addToCart(dishId) {
    if (!token) {
        loginModal.hidden = false;
        return;
    }

    try {
        const response = await fetch(`${API}/cart/add`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                dishId,
                quantity: 1
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to add dish");
        }

        showToast("Dish added to cart!");
await updateCartCount();

    } catch (error) {
        showToast(error.message, true);
    }
}
async function loadCart() {
    document.getElementById("checkoutBtn").hidden = true;
    if (!token) {
        loginModal.hidden = false;
        return;
    }

    restaurantsDiv.innerHTML = "";
    pageTitle.textContent = "Your Cart";
    message.textContent = "Loading cart...";

    try {
        const response = await fetch(`${API}/cart`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load cart");
        }

        message.textContent = "";

       if (!data.items.length) {
    document.getElementById("checkoutBtn").hidden = true;
    message.textContent = "Your cart is empty.";
    return;
}

        data.items.forEach(dish => {
            document.getElementById("checkoutBtn").hidden = false;
            const item = document.createElement("div");
            item.className = "menu-item";

            const dishId = dish.dishId ?? dish.id;

            item.innerHTML = `
                <h3>${escapeHTML(dish.name)}</h3>
                <p>Price: ₹${escapeHTML(dish.price)}</p>
                <p>Quantity: ${escapeHTML(dish.quantity)}</p>
                <p>Subtotal: ₹${escapeHTML(dish.subtotal)}</p>

                <button class="decrease-btn">−</button>
                <button class="increase-btn">+</button>
                <button class="remove-btn">Remove</button>
            `;

            item.querySelector(".increase-btn").onclick = () =>
                updateQuantity(dishId, Number(dish.quantity) + 1);

            item.querySelector(".decrease-btn").onclick = () => {
                if (Number(dish.quantity) > 1) {
                    updateQuantity(dishId, Number(dish.quantity) - 1);
                } else {
                    alert("Minimum quantity is 1. Use Remove to delete the item.");
                }
            };

            item.querySelector(".remove-btn").onclick = () =>
                removeItem(dishId);

            restaurantsDiv.appendChild(item);
        });

        const total = document.createElement("h2");
        total.textContent = `Total: ₹${data.total}`;
        restaurantsDiv.appendChild(total);

    } catch (error) {
        message.textContent = error.message;
    }
}

document.getElementById("cartBtn").onclick = loadCart;

async function updateQuantity(dishId, quantity) {
    if (quantity < 1 || quantity > 20) {
        alert("Quantity must be between 1 and 20");
        return;
    }

    try {
        const response = await fetch(`${API}/cart/item/${dishId}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ quantity: Number(quantity) })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to update quantity");
        }

        await loadCart();
        await updateCartCount();

    } catch (error) {
        console.error(error);
        showToast(error.message, true);
    }
}

async function removeItem(dishId) {
    if (!confirm("Are you sure you want to remove this item?")) {
        return;
    }

    try {
        const response = await fetch(`${API}/cart/item/${dishId}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ quantity: 0 })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to remove item");
        }

        await loadCart();
        await updateCartCount();

    } catch (error) {
        console.error(error);
        showToast(error.message, true);
    }
}
async function checkout() {
    if (!token) {
        loginModal.hidden = false;
        return;
    }

    if (!confirm("Are you sure you want to place this order?")) {
        return;
    }

    try {
        // Step 1: Confirm cart
        const confirmResponse = await fetch(`${API}/cart/confirm`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({})
        });

        const confirmData = await confirmResponse.json();

        if (!confirmResponse.ok) {
            throw new Error(confirmData.error || "Cart confirmation failed");
        }

        // Step 2: Send confirmationId to order API
        const orderResponse = await fetch(`${API}/orders`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                confirmationId: confirmData.confirmationId
            })
        });

        const orderData = await orderResponse.json();

        if (!orderResponse.ok) {
            throw new Error(orderData.error || "Unable to place order");
        }

        showToast("Order placed successfully!");
await updateCartCount();

        await loadCart();

    } catch (error) {
        console.error("Checkout error:", error);
        showToast(error.message, true);
    }
}
document.getElementById("checkoutBtn").onclick = checkout;
async function loadOrders() {
    document.getElementById("checkoutBtn").hidden = true;
    if (!token) {
        loginModal.hidden = false;
        return;
    }

    restaurantsDiv.innerHTML = "";
    pageTitle.textContent = "My Orders";
    message.textContent = "Loading orders...";

    try {
        const response = await fetch(`${API}/orders`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load orders");
        }

        message.textContent = "";

        if (!data.orders.length) {
            message.textContent = "No orders found.";
            return;
        }

        data.orders.forEach(order => {
            const card = document.createElement("div");
            card.className = "menu-item";

            const items = Array.isArray(order.items)
                ? order.items.map(item => 
                    `${item.name || item.dishName} × ${item.quantity}`
                  ).join(", ")
                : "See order details";

            card.innerHTML = `
                <h3>Order: ${escapeHTML(order.id)}</h3>
                <p>Restaurant: ${escapeHTML(order.restaurantId)}</p>
                <p>Items: ${escapeHTML(items)}</p>
                <p>Total: ₹${escapeHTML(order.total)}</p>
                <p>Status: ${escapeHTML(order.status)}</p>
                <p>Date: ${escapeHTML(
                    new Date(order.createdAt).toLocaleString("en-IN")
                )}</p>
            `;

            restaurantsDiv.appendChild(card);
        });

    } catch (error) {
        message.textContent = error.message;
    }
}

document.getElementById("ordersBtn").onclick = loadOrders;
function showToast(text, isError = false) {
    const toast = document.getElementById("toast");

    toast.textContent = text;
    toast.classList.toggle("error", isError);
    toast.hidden = false;

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
        toast.hidden = true;
    }, 3000);
}

async function updateCartCount() {
    const badge = document.getElementById("cartCount");

    if (!token) {
        badge.hidden = true;
        return;
    }

    try {
        const response = await fetch(`${API}/cart`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (!response.ok) return;

        const data = await response.json();

        const count = (data.items || []).reduce(
            (total, item) => total + Number(item.quantity),
            0
        );

        badge.textContent = count;
        badge.hidden = count === 0;

    } catch (error) {
        console.error(error);
    }
}
updateCartCount();
// User registration
const registerBtn = document.getElementById("registerBtn");
const registerModal = document.getElementById("registerModal");
const registerForm = document.getElementById("registerForm");
const registerMessage = document.getElementById("registerMessage");

registerBtn.onclick = () => {
    registerMessage.textContent = "";
    registerModal.hidden = false;
};

document.getElementById("closeRegister").onclick = () => {
    registerModal.hidden = true;
};

registerForm.onsubmit = async event => {
    event.preventDefault();

    const name = document.getElementById("regName").value.trim();
    const email = document.getElementById("regEmail").value.trim();
    const password = document.getElementById("regPassword").value;
    const city = document.getElementById("regCity").value.trim();

    registerMessage.textContent = "Creating account...";

    try {
        const response = await fetch(`${API}/auth/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name,
                email,
                password,
                city,
                diet: "veg",
                allergens: []
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Registration failed");
        }

        registerForm.reset();
        registerModal.hidden = true;

        // Registration does not assume a token is returned.
        // Open the existing login form instead.
        loginForm.reset();
        loginModal.hidden = false;
        loginMessage.textContent =
            "Account created! Please log in.";

    } catch (error) {
        registerMessage.textContent = error.message;
    }
};
