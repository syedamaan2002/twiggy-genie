require("dotenv").config({ quiet: true });

const express = require("express");
const {
  McpServer
} = require("@modelcontextprotocol/sdk/server/mcp.js");

const {
  StreamableHTTPServerTransport
} = require(
  "@modelcontextprotocol/sdk/server/streamableHttp.js"
);

const { z } = require("zod");

const API =
  process.env.BACKEND_API_URL ||
  "http://localhost:3000/api";

const PORT = process.env.PORT || 4000;

// Create a separate MCP server for each request
function createMcpServer(token) {
  const server = new McpServer({
    name: "twiggy-mcp-server",
    version: "1.0.0"
  });

  async function callAPI(endpoint, options = {}) {
    const headers = {
      ...options.headers,
      Authorization: `Bearer ${token}`
    };

    const response = await fetch(
      `${API}${endpoint}`,
      {
        ...options,
        headers
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error ||
        data.message ||
        "Backend API request failed"
      );
    }

    return data;
  }

  // KEEP all your existing server.tool(...)
  // registrations immediately below this line.
// Tool 1: Search restaurants
// Tool 1: Search restaurants
server.registerTool(
    "search_restaurants",
    {
        description:
            "Search restaurants by city, name, cuisine, minimum rating or maximum price band. Price band 1 is budget, 2 is moderate, and 3 is premium.",
        inputSchema: {
            city: z.string().optional(),
            search: z.string().optional(),
            cuisine: z.string().optional(),
            minRating: z.number().min(0).max(5).optional(),
            priceBand: z.number().int().min(1).max(3).optional()
        }
    },
    async ({ city, search, cuisine, minRating, priceBand }) => {
        try {
            const params = new URLSearchParams();

            if (city) params.set("city", city);
            if (search) params.set("search", search);
            if (cuisine) params.set("cuisine", cuisine);

            if (minRating !== undefined) {
                params.set("minRating", String(minRating));
            }

            if (priceBand !== undefined) {
                params.set("priceBand", String(priceBand));
            }

            const data = await callAPI(
                `/restaurants?${params.toString()}`
            );

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(data, null, 2)
                    }
                ]
            };

        } catch (error) {
            return {
                isError: true,
                content: [
                    {
                        type: "text",
                        text: error.message
                    }
                ]
            };
        }
    }
);

// Tool 2: Get restaurant menu
server.registerTool(
    "get_menu",
    {
        description: "Get all available dishes from a restaurant",
        inputSchema: {
            restaurantId: z.string()
                .describe("Restaurant ID, such as R001")
        }
    },
    async ({ restaurantId }) => {
        try {
            const data = await callAPI(
                `/restaurants/${encodeURIComponent(restaurantId)}/menu`
            );

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(data, null, 2)
                    }
                ]
            };

        } catch (error) {
            return {
                isError: true,
                content: [
                    {
                        type: "text",
                        text: error.message
                    }
                ]
            };
        }
    }
);
// Tool 3: View cart
server.registerTool(
    "view_cart",
    {
        description: "View the logged-in user's cart",
        inputSchema: {}
    },
    async () => {
        try {
            const data = await callAPI("/cart");

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(data, null, 2)
                    }
                ]
            };

        } catch (error) {
            return {
                isError: true,
                content: [
                    {
                        type: "text",
                        text: error.message
                    }
                ]
            };
        }
    }
);

// Tool 4: Add dish to cart
server.registerTool(
    "add_to_cart",
    {
        description: "Add a dish to the user's cart",
        inputSchema: {
            dishId: z.string()
                .describe("Dish ID from the restaurant menu"),
            quantity: z.number().int().min(1).max(20)
                .default(1)
                .describe("Number of dishes to add")
        }
    },
    async ({ dishId, quantity }) => {
        try {
            const data = await callAPI("/cart/add", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    dishId,
                    quantity
                })
            });

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(data, null, 2)
                    }
                ]
            };

        } catch (error) {
            return {
                isError: true,
                content: [
                    {
                        type: "text",
                        text: error.message
                    }
                ]
            };
        }
    }
);

server.registerTool(
  "update_cart_item",
  {
    title: "Update Cart Item",
    description: "Update the quantity of a dish in the user's cart",
    inputSchema: {
      dishId: z.string(),
      quantity: z.number().int().min(0).max(20)
    }
  },
  async ({ dishId, quantity }) => {
    try {
      const data = await callAPI(
        `/cart/item/${encodeURIComponent(dishId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ quantity })
        }
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: error.message
          }
        ],
        isError: true
      };
    }
  }
);

server.registerTool(
  "remove_from_cart",
  {
    title: "Remove From Cart",
    description: "Remove a dish from the user's cart",
    inputSchema: {
      dishId: z.string()
    }
  },
  async ({ dishId }) => {
    try {
      const data = await callAPI(
        `/cart/item/${encodeURIComponent(dishId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ quantity: 0 })
        }
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: error.message
          }
        ],
        isError: true
      };
    }
  }
);
server.registerTool(
  "preview_order",
  {
    title: "Confirm Cart",
    description: "Confirm the current cart before placing an order",
    inputSchema: {}
  },
  async () => {
    try {
      const data = await callAPI("/cart/confirm", {
        method: "POST"
      });

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: error.message
          }
        ],
        isError: true
      };
    }
  }
);
server.registerTool(
  "place_order",
  {
    title: "Place Order",
    description:
      "Place an order using a valid confirmation ID. For orders above ₹2,000, set highValueConfirmed to true only after the user explicitly approves the amount.",
    inputSchema: {
      confirmationId: z.string().min(1),
      highValueConfirmed: z.boolean().optional()
    }
  },
  async ({ confirmationId, highValueConfirmed }) => {
    try {
      const data = await callAPI("/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          confirmationId,
          highValueConfirmed
        })
      });

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: error.message
          }
        ],
        isError: true
      };
    }
  }
);
server.registerTool(
  "get_orders",
  {
    title: "Get Orders",
    description: "Retrieve the authenticated user's order history",
    inputSchema: {}
  },
  async () => {
    try {
      const data = await callAPI("/orders");

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: error.message
          }
        ],
        isError: true
      };
    }
  }
);
// Track a specific order
server.tool(
  "track_order",
  "Track an order using its order ID",
  {
    orderId: z.string().uuid()
  },
  async ({ orderId }) => {
    try {
      const data = await callAPI(`/orders/${orderId}`);

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: error.message
          }
        ]
      };
    }
  }
);

// Cancel a specific order
server.tool(
  "cancel_order",
  "Cancel a placed order using its order ID",
  {
    orderId: z.string().uuid()
  },
  async ({ orderId }) => {
    try {
      const data = await callAPI(
        `/orders/${orderId}/cancel`,
        {
          method: "PATCH"
        }
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: error.message
          }
        ]
      };
    }
  }
);
// Start MCP Server
  return server;
}

// Create the HTTP application
const app = express();

app.use(express.json());

// MCP endpoint
app.post("/mcp", async (req, res) => {
  const authorization =
    req.headers.authorization;

  if (
    !authorization ||
    !authorization.startsWith("Bearer ")
  ) {
    return res.status(401).json({
      error: "Bearer token required"
    });
  }

  const token = authorization.slice(7).trim();

  if (!token) {
    return res.status(401).json({
      error: "Bearer token required"
    });
  }

  const server = createMcpServer(token);

  const transport =
    new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true
    });

  res.on("close", () => {
    server.close().catch(console.error);
  });

  try {
    await server.connect(transport);

    await transport.handleRequest(
      req,
      res,
      req.body
    );
  } catch (error) {
    console.error("MCP error:", error.message);

    if (!res.headersSent) {
      res.status(500).json({
        error: "MCP request failed"
      });
    }
  }
});

app.listen(PORT, () => {
  console.log(
    `Twiggy MCP running on port ${PORT}`
  );

  console.log(
    `MCP endpoint: http://localhost:${PORT}/mcp`
  );
});