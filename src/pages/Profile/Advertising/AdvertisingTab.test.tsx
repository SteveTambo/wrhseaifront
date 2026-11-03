import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import AdvertisingTab from "./AdvertisingTab";
import walletReducer, { setWalletAddress } from "../../../redux/walletSlice";
import type { UserEvent } from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  cropUrl: undefined as string | undefined,
  fetchAdvertisingConfig: vi.fn(),
  fetchMyAdSubmissions: vi.fn(),
  createAdDraft: vi.fn(),
  updateAdPhotoLink: vi.fn(),
  deleteAdDraft: vi.fn(),
  createAdvertisingFeeIntent: vi.fn(),
  submitAdSubmission: vi.fn(),
  payIntent: vi.fn(),
  recovered: null as Record<string, unknown> | null,
}));

vi.mock("../../../api/advertisingApi", () => ({
  fetchAdvertisingConfig: mocks.fetchAdvertisingConfig,
  fetchMyAdSubmissions: mocks.fetchMyAdSubmissions,
  createAdDraft: mocks.createAdDraft,
  updateAdPhotoLink: mocks.updateAdPhotoLink,
  deleteAdDraft: mocks.deleteAdDraft,
  createAdvertisingFeeIntent: mocks.createAdvertisingFeeIntent,
  submitAdSubmission: mocks.submitAdSubmission,
}));
vi.mock("../../../hooks/payment/useIntentPayment", () => ({
  default: () => ({
    loading: false,
    error: null,
    payIntent: mocks.payIntent,
    recovered: mocks.recovered,
    staleIntent: null,
  }),
}));
// A configured uploader, and a cropper that finishes at once with a known photo.
vi.mock("../../../lib/adImage", async (importOriginal) => ({
  ...(await importOriginal()),
  canUploadAdPhotos: () => true,
}));
vi.mock("./PhotoCropper", () => ({
  default: ({
    onDone,
    onCancel,
  }: {
    onDone: (photo: { url: string; preview: string }) => void;
    onCancel: () => void;
  }) => (
    <div>
      <button
        onClick={() =>
          onDone({
            url:
              mocks.cropUrl ??
              "https://res.cloudinary.com/demo/image/upload/v1/a.jpg",
            preview: "blob:a",
          })
        }
      >
        Use this crop
      </button>
      <button onClick={onCancel}>Cancel crop</button>
    </div>
  ),
}));

// The 5 USDC fee plus 16% VAT and the 1.6% transaction fee.
const PAY = { name: "Pay 5.88 USDC" };
const SUBMIT = { name: "Pay 5.88 USDC & Submit" };
const CONFIG = {
  feeUsdc: 5,
  maxPhotos: 3,
  image: {
    width: 1600,
    height: 1896,
    maxBytes: 5 * 1024 * 1024,
    formats: ["jpg", "png", "webp"],
  },
  months: [
    {
      month: "2026-11",
      deadline: "2026-10-20T21:00:00Z",
      startsAt: "2026-10-31T21:00:00Z",
      endsAt: "2026-11-30T21:00:00Z",
    },
    {
      month: "2026-12",
      deadline: "2026-11-20T21:00:00Z",
      startsAt: "2026-11-30T21:00:00Z",
      endsAt: "2026-12-31T21:00:00Z",
    },
  ],
};
const photo = (over = {}) => ({
  id: "p1",
  position: 1,
  url: "https://res.cloudinary.com/demo/image/upload/v1/a.jpg",
  width: 1600,
  height: 1896,
  status: "PENDING",
  reviewNote: null,
  placement: null,
  link: null,
  ...over,
});
const submission = (over = {}) => ({
  id: "s1",
  month: "2026-11",
  status: "DRAFT",
  createdAt: "2026-10-12T00:00:00Z",
  photos: [photo()],
  payment: null,
  ...over,
});

const renderTab = () => {
  const store = configureStore({
    reducer: {
      wallet: walletReducer,
      auth: (state = { user: { id: "u1" } }) => state,
    },
  });
  store.dispatch(setWalletAddress("wallet-1"));
  return render(
    <Provider store={store}>
      <AdvertisingTab />
    </Provider>,
  );
};

async function addPhoto(user: UserEvent) {
  await user.upload(
    await screen.findByLabelText("Choose a photo"),
    new File(["x"], "a.jpg", { type: "image/jpeg" }),
  );
  await user.click(
    await screen.findByRole("button", { name: "Use this crop" }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mocks.recovered = null;
  mocks.cropUrl = undefined;
  mocks.fetchAdvertisingConfig.mockResolvedValue(CONFIG);
  mocks.fetchMyAdSubmissions.mockResolvedValue([]);
});

describe("Advertising tab", () => {
  it("shows the four subtabs, the requirements and the fee terms before anything is paid", async () => {
    renderTab();
    expect(
      await screen.findByText(/Monthly submission fee: 5 USDC/),
    ).toBeInTheDocument();
    for (const name of [
      "Add submission",
      "Submitted",
      "Accepted",
      "Rejected",
    ]) {
      expect(screen.getByRole("tab", { name })).toBeInTheDocument();
    }
    expect(
      screen.getByText(/Rejected submissions are non-refundable/),
    ).toBeInTheDocument();
    expect(screen.getByText(/1600 × 1896 pixels/)).toBeInTheDocument();
    expect(
      screen.getByText(/right to use the photography publicly/),
    ).toBeInTheDocument();
  });

  it("will not pay until there is a photo and the terms are acknowledged", async () => {
    const user = userEvent.setup();
    renderTab();
    await addPhoto(user);
    const pay = screen.getByRole("button", SUBMIT);
    expect(pay).toBeDisabled();
    await user.click(screen.getByRole("checkbox"));
    expect(pay).toBeEnabled();
  });

  it("saves a photo's destination link with its draft", async () => {
    const user = userEvent.setup();
    mocks.createAdDraft.mockResolvedValue(submission());
    renderTab();
    await addPhoto(user);
    await user.type(
      screen.getByRole("textbox", {
        name: "Photo 1 destination link (optional)",
      }),
      "https://shop.example/collection",
    );
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", SUBMIT));
    await waitFor(() =>
      expect(mocks.createAdDraft).toHaveBeenCalledWith({
        month: "2026-11",
        photos: [
          {
            url: "https://res.cloudinary.com/demo/image/upload/v1/a.jpg",
            link: "https://shop.example/collection",
          },
        ],
        termsAccepted: true,
      }),
    );
  });

  it("saves the draft, pays 5 USDC, submits with the receipt, and lands on Submitted", async () => {
    const user = userEvent.setup();
    mocks.createAdDraft.mockResolvedValue(submission());
    mocks.createAdvertisingFeeIntent.mockResolvedValue({ intentId: "i1" });
    mocks.payIntent.mockResolvedValue({ success: true, signature: "sig1" });
    mocks.submitAdSubmission.mockResolvedValue(
      submission({ status: "SUBMITTED" }),
    );
    renderTab();
    await addPhoto(user);
    await user.click(screen.getByRole("checkbox"));
    mocks.fetchMyAdSubmissions.mockResolvedValue([
      submission({
        status: "SUBMITTED",
        submittedAt: "2026-10-13T00:00:00Z",
        payment: {
          intentId: "i1",
          txSignature: "sig1",
          amountUsdc: 5,
          paidAt: "2026-10-13T00:00:00Z",
        },
      }),
    ]);
    await user.click(screen.getByRole("button", SUBMIT));
    expect(mocks.createAdDraft).toHaveBeenCalledWith({
      month: "2026-11",
      photos: [
        {
          url: "https://res.cloudinary.com/demo/image/upload/v1/a.jpg",
          link: null,
        },
      ],
      termsAccepted: true,
    });
    await user.click(await screen.findByRole("button", PAY));
    expect(mocks.createAdvertisingFeeIntent).toHaveBeenCalledWith(
      "s1",
      expect.any(String),
      null,
    );
    expect(mocks.payIntent).toHaveBeenCalledWith({
      intentId: "i1",
      walletAddress: "wallet-1",
      paymentMethod: "USDC",
    });
    await waitFor(() =>
      expect(mocks.submitAdSubmission).toHaveBeenCalledWith("s1", {
        intentId: "i1",
        txSignature: "sig1",
      }),
    );
    expect(await screen.findByText("Submitted for review")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(await screen.findByText(/Paid 5 USDC/)).toBeInTheDocument();
    expect(screen.getByText("In review")).toBeInTheDocument();
  });

  it("after a payment lands but the submit fails, offers a retry and never charges again", async () => {
    const user = userEvent.setup();
    mocks.fetchMyAdSubmissions.mockResolvedValue([submission()]);
    mocks.createAdvertisingFeeIntent.mockResolvedValue({ intentId: "i1" });
    mocks.payIntent.mockResolvedValue({ success: true, signature: "sig1" });
    mocks.submitAdSubmission
      .mockRejectedValueOnce({
        response: {
          data: { message: "Could not verify the advertising payment." },
        },
      })
      .mockResolvedValue(submission({ status: "SUBMITTED" }));
    renderTab();
    await user.click(await screen.findByRole("button", SUBMIT));
    await user.click(await screen.findByRole("button", PAY));
    expect(await screen.findByText(/Payment confirmed/)).toBeInTheDocument();
    expect(screen.queryByRole("button", PAY)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Finish submission" }));
    expect(await screen.findByText("Submitted for review")).toBeInTheDocument();
    expect(mocks.payIntent).toHaveBeenCalledTimes(1);
    expect(mocks.createAdvertisingFeeIntent).toHaveBeenCalledTimes(1);
  });

  it("stops at three photos and says one will be selected", async () => {
    const user = userEvent.setup();
    renderTab();
    expect(
      await screen.findByText(/Submit up to 3 photos. We select one of them/),
    ).toBeInTheDocument();
    for (let n = 0; n < 3; n += 1) {
      mocks.cropUrl = `https://res.cloudinary.com/demo/image/upload/v1/p${n}.jpg`;
      await addPhoto(user);
    }
    expect(screen.getByText("Photos (3/3)")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Photo limit reached/ }),
    ).toBeDisabled();
  });

  it("an unpaid draft offers payment or deletion instead of a second form", async () => {
    const user = userEvent.setup();
    mocks.fetchMyAdSubmissions.mockResolvedValue([submission()]);
    mocks.deleteAdDraft.mockResolvedValue(undefined);
    renderTab();
    expect(
      await screen.findByText(/Unpaid draft for November 2026/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Add a photo/ }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete draft" }));
    expect(mocks.deleteAdDraft).toHaveBeenCalledWith("s1");
  });

  it("a month that already has a paid submission cannot be submitted again", async () => {
    mocks.fetchMyAdSubmissions.mockResolvedValue([
      submission({ status: "SUBMITTED" }),
    ]);
    renderTab();
    expect(
      await screen.findByText(
        /already have a submitted entry for November 2026/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Add a photo/ }),
    ).not.toBeInTheDocument();
  });

  it("lists accepted photos with their dates and status, and rejected ones with the reason", async () => {
    const user = userEvent.setup();
    mocks.fetchMyAdSubmissions.mockResolvedValue([
      submission({
        id: "a1",
        status: "ACCEPTED",
        reviewedAt: "2026-10-25T00:00:00Z",
        photos: [
          photo({
            id: "x",
            status: "ACCEPTED",
            placement: {
              slot: 2,
              month: "2026-11",
              startsAt: "2026-10-31T21:00:00Z",
              endsAt: "2026-11-30T21:00:00Z",
              displayStatus: "SCHEDULED",
            },
          }),
          photo({
            id: "y",
            position: 2,
            status: "REJECTED",
            reviewNote: "Logo is hidden",
          }),
        ],
      }),
      submission({
        id: "r1",
        month: "2026-12",
        status: "REJECTED",
        reviewedAt: "2026-10-26T00:00:00Z",
        photos: [
          photo({
            id: "z",
            status: "REJECTED",
            reviewNote: "Image too dark to read",
          }),
        ],
      }),
    ]);
    renderTab();
    await user.click(await screen.findByRole("tab", { name: /Accepted/ }));
    expect(await screen.findByText("Scheduled")).toBeInTheDocument();
    expect(
      screen.getByText("From 1 Nov 2026, until a new photo takes this slot"),
    ).toBeInTheDocument();
    expect(screen.getByText("Logo is hidden")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /Rejected/ }));
    expect(
      await screen.findByText("Image too dark to read"),
    ).toBeInTheDocument();
    expect(screen.getByText(/non-refundable/)).toBeInTheDocument();
  });

  it("lets a merchant edit an accepted photo's destination link", async () => {
    const user = userEvent.setup();
    mocks.fetchMyAdSubmissions.mockResolvedValue([
      submission({
        status: "ACCEPTED",
        photos: [photo({ id: "accepted-photo", status: "ACCEPTED" })],
      }),
    ]);
    mocks.updateAdPhotoLink.mockResolvedValue(
      submission({
        status: "ACCEPTED",
        photos: [
          photo({
            id: "accepted-photo",
            status: "ACCEPTED",
            link: "https://shop.example/collection",
          }),
        ],
      }),
    );
    renderTab();
    await user.click(await screen.findByRole("tab", { name: /Accepted/ }));
    const input = await screen.findByRole("textbox", {
      name: "Photo 1 destination link (optional)",
    });
    await user.type(input, "https://shop.example/collection");
    await user.click(screen.getByRole("button", { name: "Save link" }));
    await waitFor(() =>
      expect(mocks.updateAdPhotoLink).toHaveBeenCalledWith(
        "s1",
        "accepted-photo",
        "https://shop.example/collection",
      ),
    );
    expect(await screen.findByText("Link saved.")).toBeInTheDocument();
  });

  it("says so when submissions are closed", async () => {
    mocks.fetchAdvertisingConfig.mockResolvedValue({ ...CONFIG, months: [] });
    renderTab();
    expect(
      await screen.findByText(/Submissions are closed/),
    ).toBeInTheDocument();
  });
});

describe("the months on offer", () => {
  it("offers the month under way, and says its photo goes up on approval", async () => {
    const user = userEvent.setup();
    mocks.fetchAdvertisingConfig.mockResolvedValue({
      ...CONFIG,
      months: [
        {
          month: "2026-10",
          deadline: "2026-10-20T21:00:00Z",
          startsAt: "2026-09-30T21:00:00Z",
          endsAt: "2026-10-31T21:00:00Z",
        },
        ...CONFIG.months,
      ],
    });
    renderTab();
    expect(
      await screen.findByText(
        /This month is under way: a selected photo goes up as soon as it is approved, and stays until a new photo takes its slot./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Submissions close\s+20 Oct 2026/),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("combobox", { name: "Advertising month" }),
    );
    expect(
      screen.getByRole("option", { name: "October 2026" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "November 2026" }),
    ).toBeInTheDocument();
  });
});
