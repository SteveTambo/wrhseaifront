/* Generated from docs/openapi.json. Do not edit by hand. */
export interface components {
  schemas: {
    ConsumerDeliveryDetails: {
      name: string;
      email: string | "";
      phone: string;
      address: string;
      city: string;
      province: string;
      country:
        | "AE"
        | "KE"
        | "US"
        | "ZA"
        | "NG"
        | "GB"
        | "CA"
        | "AU"
        | "SG"
        | "DE"
        | "NL"
        | "IE"
        | "PT"
        | "ES"
        | "FR"
        | "CH"
        | "GH"
        | "UG"
        | "TZ"
        | "RW"
        | "BR"
        | "";
      autofillCheckouts?: boolean;
    };
    ConsumerDeliveryDetailsResponse: {
      name: string;
      email: string | "";
      phone: string;
      address: string;
      city: string;
      province: string;
      country:
        | "AE"
        | "KE"
        | "US"
        | "ZA"
        | "NG"
        | "GB"
        | "CA"
        | "AU"
        | "SG"
        | "DE"
        | "NL"
        | "IE"
        | "PT"
        | "ES"
        | "FR"
        | "CH"
        | "GH"
        | "UG"
        | "TZ"
        | "RW"
        | "BR"
        | "";
      autofillCheckouts: boolean;
    };
  };
}

export interface paths {
  "/api/account/me/delivery-details": {
    get: {
      responses: {
        "200": {
          description: "The consumer's delivery profile, or empty fields.";
          content: {
            "application/json": {
              data: components["schemas"]["ConsumerDeliveryDetailsResponse"];
            };
          };
        };
        "400": {
          description: "Invalid request.";
        };
        "401": {
          description: "Authentication required.";
        };
        "403": {
          description: "Consumer account required.";
        };
      };
    };
    put: {
      requestBody: {
        content: {
          "application/json": components["schemas"]["ConsumerDeliveryDetails"];
        };
      };
      responses: {
        "200": {
          description: "The saved delivery profile.";
          content: {
            "application/json": {
              data: components["schemas"]["ConsumerDeliveryDetailsResponse"];
            };
          };
        };
        "400": {
          description: "Invalid delivery details.";
        };
        "401": {
          description: "Authentication required.";
        };
        "403": {
          description: "Consumer account required.";
        };
      };
    };
  };
}
