import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchServiceStatus,
  serviceStatus,
  unknownServiceStatus,
} from "./service-status";

const up = { isOperational: true };
const down = { isOperational: false };

describe("serviceStatus", () => {
  it("is unknown without a summary", () => {
    expect(serviceStatus(undefined)).toEqual(unknownServiceStatus);
    expect(serviceStatus({})).toEqual(unknownServiceStatus);
  });

  it("says all systems are operational", () => {
    expect(serviceStatus({ overallStatus: up })).toEqual({
      tone: "success",
      text: "All systems operational",
    });
  });

  it("puts maintenance first", () => {
    expect(
      serviceStatus({ overallStatus: up, ongoingScheduledMaintenance: [{}] }),
    ).toEqual({ tone: "accent", text: "Under maintenance" });
  });

  it("tells a partial from a major outage", () => {
    expect(
      serviceStatus({
        overallStatus: down,
        resources: [{ currentStatus: up }, { currentStatus: down }],
      }),
    ).toEqual({ tone: "warning", text: "Partial outage" });
    expect(
      serviceStatus({
        overallStatus: down,
        resources: [
          { currentStatus: down },
          { currentStatus: down },
          { currentStatus: up, isMonitored: false },
        ],
      }),
    ).toEqual({ tone: "danger", text: "Major outage" });
  });
});

describe("fetchServiceStatus", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads the summary", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ overallStatus: up })),
    );
    expect((await fetchServiceStatus()).tone).toBe("success");
  });

  it("falls back when the status page fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 502 })),
    );
    expect(await fetchServiceStatus()).toEqual(unknownServiceStatus);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("timeout");
      }),
    );
    expect(await fetchServiceStatus()).toEqual(unknownServiceStatus);
  });
});
