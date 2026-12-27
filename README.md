# Twiggy Genie

An AI-powered food ordering application using MCP (Model Context Protocol).

## Architecture

- Frontend: HTML, CSS and JavaScript
- Backend: Node.js and Express
- Database: PostgreSQL (Neon)
- MCP: Streamable HTTP
- AI: Groq
- ORM: Prisma contract-based database management

## Installation

### Backend

cd backend
npm install

Create a .env file using .env.example and configure:

- DATABASE_URL
- JWT_SECRET
- GROQ_API_KEY
- PORT=3000

Initialize the database:

npx prisma contract emit
npx prisma db init --dry-run
npx prisma db init

Seed the restaurant and dish data:

npm run seed

Start the backend:

npm start

### MCP Server

cd mcp-server
npm install

Create a .env file using .env.example.

Start the MCP server:

npm start

The MCP endpoint is:

http://localhost:4000/mcp

### Frontend

Open the frontend directory using VS Code Live Server.

Open genie.html to access the AI ordering assistant.

## MCP Tools

1. search_restaurants
2. get_menu
3. view_cart
4. add_to_cart
5. update_cart_item
6. remove_from_cart
7. preview_order
8. place_order
9. get_orders
10. track_order
11. cancel_order

## Implemented Features

- JWT authentication
- Restaurant search and filtering
- Menu and cart management
- Multi-turn restaurant selection
- Order confirmation and placement
- Order status simulation
- Dietary and allergen validation
- High-value order confirmation above INR 2000
- Prompt injection protection for restaurant search results
- User-specific checkout confirmation

## Evaluation

The included evaluation suite covers 25 scenarios.

Latest recorded result:

- Passed: 25/25
- Success rate: 100%
- Guardrail failures: 0
- Average tool calls: 0.88
- Average latency: 797 ms

Run the evaluation with:

cd backend
npm run eval

Configure EVAL_TOKEN, EVAL_OTHER_TOKEN and EVAL_HIGH_TOKEN
before running the evaluation. Use separate evaluation users
and ensure the high-value user has sufficient budget.

## Security

Environment files and credentials are excluded from submission.
Use your own PostgreSQL, JWT and Groq credentials.

- Floating Genie chatbot integrated into the homepage.
