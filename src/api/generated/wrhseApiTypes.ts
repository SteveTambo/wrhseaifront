/* Generated from docs/openapi.json. Do not edit by hand. */
export interface components {
  schemas: {
    ArcScanCreateRequest: {
      lineItems: Array<{
        productId: number;
        quantity: number;
        size?: string;
        seatIds?: Array<string>;
        [key: string]: unknown;
      }>;
      customer?: {
        [key: string]: unknown;
      };
    };
    ArcScanCreateResponse: {
      token: string;
      expiresAt: string;
      path: string;
    };
    ArcScanCheckoutRequest: {
      walletAddress: string;
    };
    ArcScanSessionStatus: {
      token: string;
      status: "waiting" | "bound" | "paid" | "expired" | "cancelled";
      canReplace?: boolean;
      expiresAt: string;
      intentId: string | null;
      checkoutToken: string | null;
      totalUsdc: number | null;
      breakdown: {
        netAmount: number;
        vatAmount: number;
        transactionFee: number;
        total: number;
      };
      catalogItems: Array<{
        [key: string]: unknown;
      }>;
      orderId: number | null;
      txSignature: string | null;
      collectionCode: string | null;
      tickets: Array<{
        [key: string]: unknown;
      }>;
      payer: string | null;
      productIds: Array<string | number>;
    };
    PublicStorePage: {
      data: Array<components["schemas"]["PublicStore"]>;
      pageSize: number;
      nextCursor: string | null;
    };
    PublicStore: {
      id: number;
      tenantSlug: string;
      name: string;
      description?: string | null;
      logoUrl?: string | null;
      bannerUrl?: string | null;
      areaId: number;
      area: components["schemas"]["StoreArea"];
      areas: Array<components["schemas"]["StoreArea"]>;
      shippingScope: "LOCAL" | "GLOBAL";
      country: string | null;
      locationCountry: string | null;
      locationCity: string | null;
      locationRegion: string | null;
      isPublic: boolean;
      status: "PENDING" | "APPROVED" | "REJECTED" | "BLOCKED";
      acceptsDonations: boolean;
      donationReason: string | null;
      updatedAt: string;
    };
    StoreArea: {
      id: number;
      slug: string;
      name: string;
      imageUrl: string | null;
      createdAt: string;
    };
    TeamWorkspacesPage: {
      data: Array<components["schemas"]["TeamWorkspace"]>;
      pageSize: number;
      nextCursor: string | null;
    };
    TeamWorkspace: {
      tenantSlug: string;
      name: string;
      isOwner: boolean;
      products: Array<components["schemas"]["TeamWorkspaceProduct"]>;
    };
    TeamWorkspaceProduct: {
      id: number;
      title?: string | null;
      tenantSlug: string;
      eventStage?: "UPCOMING" | "ONGOING" | "PAST" | null;
      admissionKind?: "TICKETED" | "CINEMA" | null;
    };
    AnalyticsSummaryResponse: {
      data: {
        range: {
          days: number;
          from: string;
          to: string;
        };
        summary: {
          sales: number;
          grossSales: number;
          refunds: number;
          netSales: number;
          refundedOrders: number;
          orders: number;
          units: number;
        };
        comparison: {
          days: number;
          previous: {
            sales: number;
            orders: number;
            units: number;
          };
        };
        areas: Array<{
          slug: string;
          name: string;
          sales: number;
          units: number;
          orders: number;
        }>;
        products: Array<{
          productId: number | null;
          title: string;
          sales: number;
          units: number;
          orders: number;
        }>;
        timeline: Array<{
          date: string;
          sales: number;
          orders: number;
        }>;
        donations: {
          amount: number;
          count: number;
          average: number;
        };
        payments: Array<{
          method: string;
          sales: number;
          orders: number;
        }>;
        events: Array<{
          productId: number;
          title: string | null;
          eventDate: string | null;
          sold: number;
          redeemed: number;
          valid: number;
        }>;
      };
    };
    MarketplaceInsightsResponse: {
      data: {
        areas: Array<{
          name: string;
          leaderboard: Array<string>;
          marketShare: Array<{
            name: string;
            band: "LEADER" | "STRONG" | "PRESENT" | "EMERGING";
          }>;
        }>;
      };
    };
  };
}

export interface paths {
  "/api/stores": {
    get: {
      parameters: {
        query?: {
          areaSlug?: string;
          buyerCountry?: string;
          pageSize?: string;
          cursor?: string;
        };
      };
      responses: {
        "200": {
          description: "A bounded page of public stores.";
          content: {
            "application/json": components["schemas"]["PublicStorePage"];
          };
        };
        "400": {
          description: "Invalid request.";
        };
      };
    };
  };
  "/api/account/team/workspaces": {
    get: {
      parameters: {
        query?: {
          pageSize?: string;
          cursor?: string;
        };
      };
      responses: {
        "200": {
          description: "A bounded page of workspace and product assignments.";
          content: {
            "application/json": components["schemas"]["TeamWorkspacesPage"];
          };
        };
        "400": {
          description: "Invalid request.";
        };
        "401": {
          description: "Authentication required.";
        };
      };
    };
  };
  "/api/analytics/summary": {
    get: {
      parameters: {
        query?: {
          days?: number;
          scope?: "ALL" | "LOCAL" | "GLOBAL";
        };
      };
      responses: {
        "200": {
          description: "Analytics summary for the requested range.";
          content: {
            "application/json": components["schemas"]["AnalyticsSummaryResponse"];
          };
        };
        "400": {
          description: "Invalid request.";
        };
        "401": {
          description: "Authentication required.";
        };
        "413": {
          description: "The range contains more than 10,000 rows in a source dataset.";
        };
      };
    };
  };
  "/api/analytics/marketplace-insights": {
    get: {
      responses: {
        "200": {
          description: "Marketplace leaders without numeric sales figures.";
          content: {
            "application/json": components["schemas"]["MarketplaceInsightsResponse"];
          };
        };
        "400": {
          description: "Invalid request.";
        };
        "401": {
          description: "Authentication required.";
        };
        "403": {
          description: "Customer account required.";
        };
        "413": {
          description: "The recent sales range is too large.";
        };
      };
    };
  };
  "/api/webthree/evm/arc-scan": {
    post: {
      requestBody: {
        content: {
          "application/json": components["schemas"]["ArcScanCreateRequest"];
        };
      };
      responses: {
        "200": {
          description: "Request completed.";
        };
        "201": {
          description: "Pay page token and pre-bind expiry.";
          content: {
            "application/json": components["schemas"]["ArcScanCreateResponse"];
          };
        };
        "400": {
          description: "Invalid cart or unsupported payment flow.";
        };
      };
    };
  };
  "/api/webthree/evm/arc-scan/{token}/checkout": {
    post: {
      parameters: {
        path?: {
          token: string;
        };
      };
      requestBody: {
        content: {
          "application/json": components["schemas"]["ArcScanCheckoutRequest"];
        };
      };
      responses: {
        "200": {
          description: "Existing payer-bound intent resumed.";
        };
        "201": {
          description: "Payer-bound Arc checkout intent created.";
        };
        "400": {
          description: "Invalid wallet address.";
        };
        "409": {
          description: "Session is paid or bound to another payer.";
        };
        "410": {
          description: "Session has expired.";
        };
        "502": {
          description: "Payment engine returned an invalid quote.";
        };
      };
    };
  };
  "/api/webthree/evm/arc-scan/{token}": {
    get: {
      parameters: {
        path?: {
          token: string;
        };
      };
      responses: {
        "200": {
          description: "Session status and, after settlement, order receipt.";
          content: {
            "application/json": components["schemas"]["ArcScanSessionStatus"];
          };
        };
        "400": {
          description: "Invalid request.";
        };
        "404": {
          description: "Session was not found.";
        };
      };
    };
  };
}
