export const orders = [
  {
    id: "order-1",
    externalOrderId: "ORD-1001",
    createdAt: "2026-09-20T10:00:00.000Z",
    status: "PLACED",
    customerName: "Amina",
    customerEmail: "amina@example.com",
    deliveryAddress: "1 Main St",
    deliveryCity: "Nairobi",
    deliveryProvince: "Nairobi",
    deliveryCountry: "KE",
    totalAmount: 12.5,
    txSignature: "5".repeat(70),
    items: [{ quantity: 2, title: "Pass", productId: 7 }],
  },
];
