import { afterEach, describe, expect, it } from "vitest";
import {
  clearPaidPublicationFee,
  publicationFeeOwner,
  readPaidPublicationFee,
  savePaidPublicationFee,
} from "./paidPublicationFee";

const FEE = { intentId: "intent-1", txSignature: "sig-1" };
const A = publicationFeeOwner("user-A", "shop");
const B = publicationFeeOwner("user-B", "shop");

afterEach(() => sessionStorage.clear());

describe("paidPublicationFee", () => {
  it("returns a saved fee to the account that paid it", () => {
    savePaidPublicationFee(FEE, A);
    expect(readPaidPublicationFee(A)).toEqual(FEE);
  });

  it("does not hand one account's fee to another", () => {
    savePaidPublicationFee(FEE, A);
    expect(readPaidPublicationFee(B)).toBeNull();
  });

  it("treats the same merchant's other store as another owner", () => {
    savePaidPublicationFee(FEE, A);
    expect(
      readPaidPublicationFee(publicationFeeOwner("user-A", "other-shop")),
    ).toBeNull();
  });

  it("keeps the fee when another account clears theirs", () => {
    savePaidPublicationFee(FEE, A);
    clearPaidPublicationFee(B);
    expect(readPaidPublicationFee(A)).toEqual(FEE);
    clearPaidPublicationFee(A);
    expect(readPaidPublicationFee(A)).toBeNull();
  });

  it("keeps A's fee when B saves and then clears theirs", () => {
    const other = { intentId: "intent-2", txSignature: "sig-2" };
    savePaidPublicationFee(FEE, A);
    savePaidPublicationFee(other, B);
    expect(readPaidPublicationFee(B)).toEqual(other);
    clearPaidPublicationFee(B);

    expect(readPaidPublicationFee(B)).toBeNull();
    expect(readPaidPublicationFee(A)).toEqual(FEE);
  });

  it("does not assign an ownerless legacy fee to a signed-in account", () => {
    sessionStorage.setItem("wrhse.paid-publication-fee", JSON.stringify(FEE));
    expect(readPaidPublicationFee(B)).toBeNull();
    expect(readPaidPublicationFee()).toEqual(FEE);
    clearPaidPublicationFee(B);
    expect(readPaidPublicationFee()).toEqual(FEE);
  });
});
