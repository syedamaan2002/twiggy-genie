const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const messages = document.getElementById("messages");

const API = "https://twiggy-genie-backend-paaa.onrender.com/api";

function addMessage(text, role) {
    const message = document.createElement("div");

    message.className = `${role}-message`;
    message.textContent = text;

    messages.appendChild(message);
    messages.scrollTop = messages.scrollHeight;
}

chatForm.addEventListener("submit", async event => {
    event.preventDefault();

    const message = userInput.value.trim();

    if (!message) return;

    const token = localStorage.getItem("token");

    if (!token) {
        addMessage(
            "Please log in from the homepage before using Genie.",
            "assistant"
        );
        return;
    }

    addMessage(message, "user");

    userInput.value = "";
    userInput.disabled = true;

    try {
        const response = await fetch(`${API}/genie/chat`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ message })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Something went wrong.");
        }

        addMessage(data.reply, "assistant");

    } catch (error) {
        addMessage(error.message, "assistant");
    } finally {
        userInput.disabled = false;
        userInput.focus();
    }
});