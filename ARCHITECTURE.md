\# Twiggy Genie Architecture



\## System architecture



```mermaid

graph TD

&#x20;   A\[Frontend - HTML CSS JavaScript]

&#x20;   B\[Express Backend API]

&#x20;   C\[Neon PostgreSQL Database]

&#x20;   D\[Genie AI Agent]

&#x20;   E\[Groq LLM]

&#x20;   F\[MCP Server]

&#x20;   A --> B

&#x20;   B --> C

&#x20;   B --> D

&#x20;   D --> E

&#x20;   D --> F

&#x20;   F --> B

```



\## Technology stack



\- Frontend: HTML, CSS, JavaScript

\- Backend: Node.js, Express

\- Database: Neon PostgreSQL

\- AI: Groq API

\- Tool integration: Model Context Protocol

\- Authentication: JWT



\## Data model



\- User: authentication and dietary preferences

\- Restaurant: location, cuisine, rating and availability

\- Dish: price, dietary type and allergens

\- Cart and CartItem: selected dishes and quantities

\- Order and OrderItem: confirmed purchases

\- Confirmation: time-limited checkout confirmation



\## Key design decisions



\- Server-side dietary and allergen validation prevents unsafe ordering.

\- Explicit confirmation is required before placing orders.

\- Restaurant data is sanitized before being passed to the AI.

\- Direct tool execution handles supported requests without unnecessary LLM calls.

\- PostgreSQL transactions protect order creation.



\## Trade-offs



Conversation and restaurant-selection memory are currently stored in process memory. Persistent memory and streaming responses are future improvements.

