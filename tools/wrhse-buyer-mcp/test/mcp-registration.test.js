import test from "node:test";
import assert from "node:assert/strict";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerBuyerTools } from "../src/tools.js";

test("registers buyer tools and form-mode approval with the installed MCP SDK", () => {
  const server = new McpServer({ name: "test-buyer", version: "0.1.0" });
  const buyer = {
    searchProducts: async () => [],
    prepareCheckout: async () => ({}),
    purchaseCheckout: async () => ({}),
    recoverCheckout: async () => ({}),
  };

  assert.doesNotThrow(() => registerBuyerTools(server, buyer));
  assert.equal(typeof server.server.elicitInput, "function");
});
