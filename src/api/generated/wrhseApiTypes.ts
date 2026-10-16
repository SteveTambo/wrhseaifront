/* Generated from docs/openapi.json. Do not edit by hand. */
export interface components {
  schemas: {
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
}
