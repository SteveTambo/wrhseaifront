import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Mock } from "vitest";
import { render, screen, act } from "@testing-library/react";
import TicketScanner, { isScanSupported } from "./TicketScanner";

import type QrDecoder from "jsqr";

// Mock the dynamic import of jsqr
vi.mock("jsqr", () => {
  return {
    default: vi.fn(),
  };
});

// jsdom has no BarcodeDetector; tests install and remove it on this view.
const globalShim = globalThis as unknown as { BarcodeDetector?: unknown };

// jsQR's real return type has more fields; the tests only read `data`.
const qrResult = (data: string) =>
  ({ data }) as unknown as ReturnType<typeof QrDecoder>;

describe("TicketScanner", () => {
  let mockGetUserMedia: Mock;
  let mockTrackStop: Mock;
  let mockPlay: Mock;

  beforeEach(() => {
    vi.useFakeTimers();

    // Reset mocks
    mockTrackStop = vi.fn();
    mockGetUserMedia = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: mockTrackStop }],
    });

    // Stub navigator.mediaDevices
    Object.defineProperty(global.navigator, "mediaDevices", {
      value: {
        getUserMedia: mockGetUserMedia,
      },
      writable: true,
      configurable: true,
    });

    // Mock HTMLVideoElement.play
    mockPlay = vi.fn().mockResolvedValue(undefined);
    window.HTMLMediaElement.prototype.play = mockPlay;

    // Remove BarcodeDetector by default
    Reflect.deleteProperty(globalThis, "BarcodeDetector");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe("isScanSupported", () => {
    it("returns true when getUserMedia is available", () => {
      expect(isScanSupported()).toBe(true);
    });

    it("returns false when getUserMedia is missing", () => {
      Object.defineProperty(global.navigator, "mediaDevices", {
        value: undefined,
        writable: true,
        configurable: true,
      });
      expect(isScanSupported()).toBe(false);
    });
  });

  describe("rendering and permissions", () => {
    it("renders nothing when open is false", () => {
      const { container } = render(<TicketScanner open={false} />);
      expect(container.firstChild).toBeNull();
    });

    it("requests camera access when opened", async () => {
      render(
        <TicketScanner open={true} onDetected={vi.fn()} onClose={vi.fn()} />,
      );

      expect(mockGetUserMedia).toHaveBeenCalledWith({
        video: { facingMode: { ideal: "environment" } },
      });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(mockPlay).toHaveBeenCalled();
    });

    it("shows error if camera permission is denied", async () => {
      const error = new Error();
      error.name = "NotAllowedError";
      mockGetUserMedia.mockRejectedValueOnce(error);

      render(
        <TicketScanner open={true} onDetected={vi.fn()} onClose={vi.fn()} />,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(screen.getByText(/Camera access was blocked/i)).toBeTruthy();
      expect(mockPlay).not.toHaveBeenCalled();
    });

    it("shows generic error if camera fails for other reasons", async () => {
      mockGetUserMedia.mockRejectedValueOnce(new Error("Unknown error"));

      render(
        <TicketScanner open={true} onDetected={vi.fn()} onClose={vi.fn()} />,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(screen.getByText(/Couldn't start the camera/i)).toBeTruthy();
    });
  });

  describe("decoding logic", () => {
    const triggerDetectionInterval = async (videoReadyState = 2) => {
      // Fake video readyState so the interval proceeds
      Object.defineProperty(window.HTMLMediaElement.prototype, "readyState", {
        get: () => videoReadyState,
        configurable: true,
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(250);
      });
    };

    it("uses BarcodeDetector if available natively", async () => {
      const mockDetect = vi.fn().mockResolvedValue([{ rawValue: "QR_123" }]);
      globalShim.BarcodeDetector = vi.fn().mockImplementation(function () {
        return { detect: mockDetect };
      });

      const onDetected = vi.fn();
      render(
        <TicketScanner open={true} onDetected={onDetected} onClose={vi.fn()} />,
      );

      // Wait for camera to initialize
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(mockPlay).toHaveBeenCalled();

      await triggerDetectionInterval();

      expect(globalShim.BarcodeDetector).toHaveBeenCalledWith({
        formats: ["qr_code"],
      });
      expect(mockDetect).toHaveBeenCalled();
      expect(onDetected).toHaveBeenCalledWith("QR_123");
      expect(mockTrackStop).toHaveBeenCalled(); // Stops camera after detection
    });

    it("falls back to jsQR if BarcodeDetector is missing", async () => {
      // Import the mocked jsQR to manipulate its return value
      const { default: jsQR } = await import("jsqr");
      vi.mocked(jsQR).mockReturnValueOnce(qrResult("JSQR_123"));

      // Mock canvas operations used by the jsQR fallback
      const mockDrawImage = vi.fn();
      const mockGetImageData = vi.fn().mockReturnValue({ data: [] });
      window.HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
        drawImage: mockDrawImage,
        getImageData: mockGetImageData,
      });

      // Provide non-zero dimensions to pass the 0-check
      Object.defineProperty(window.HTMLVideoElement.prototype, "videoWidth", {
        value: 640,
        configurable: true,
      });
      Object.defineProperty(window.HTMLVideoElement.prototype, "videoHeight", {
        value: 480,
        configurable: true,
      });

      const onDetected = vi.fn();
      render(
        <TicketScanner open={true} onDetected={onDetected} onClose={vi.fn()} />,
      );

      // Wait for camera initialization (which includes the async dynamic import)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(mockPlay).toHaveBeenCalled();

      await triggerDetectionInterval();

      expect(jsQR).toHaveBeenCalled();
      expect(onDetected).toHaveBeenCalledWith("JSQR_123");
      expect(mockTrackStop).toHaveBeenCalled();
    });

    it("stops stream tracks on unmount", async () => {
      const { unmount } = render(
        <TicketScanner open={true} onDetected={vi.fn()} onClose={vi.fn()} />,
      );

      // Wait for camera to initialize
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(mockPlay).toHaveBeenCalled();

      unmount();

      expect(mockTrackStop).toHaveBeenCalled();
    });

    it("does not race multiple decodes", async () => {
      const mockDetect = vi.fn().mockImplementation(() => {
        return new Promise((resolve) => {
          // Slow detection that takes longer than 250ms
          setTimeout(() => resolve([{ rawValue: "SLOW_QR" }]), 500);
        });
      });
      globalShim.BarcodeDetector = vi.fn().mockImplementation(function () {
        return { detect: mockDetect };
      });

      const onDetected = vi.fn();
      render(
        <TicketScanner open={true} onDetected={onDetected} onClose={vi.fn()} />,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(mockPlay).toHaveBeenCalled();

      // Advance by 250ms -> starts first decode
      await triggerDetectionInterval();

      // Advance by another 250ms -> interval fires again but should skip because decodingRef is true
      await triggerDetectionInterval();

      // Advance past the 500ms mark to resolve the first decode
      await vi.advanceTimersByTimeAsync(300);

      expect(mockDetect).toHaveBeenCalledTimes(1);
      expect(onDetected).toHaveBeenCalledWith("SLOW_QR");
      expect(onDetected).toHaveBeenCalledTimes(1);
    });
  });
});
