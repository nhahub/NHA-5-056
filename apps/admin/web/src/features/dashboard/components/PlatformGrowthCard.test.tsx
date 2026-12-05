import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PlatformGrowthCard, type GrowthMetric } from "./PlatformGrowthCard";

const ranges = [
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
];

function renderCard(metrics: GrowthMetric[]) {
  return render(
    <PlatformGrowthCard
      metrics={metrics}
      rangeDays={30}
      ranges={ranges}
      onRangeChange={() => {}}
      canViewReports
    />,
  );
}

describe("PlatformGrowthCard", () => {
  it("shows New instead of 0% when the previous period had no registrations", () => {
    renderCard([
      {
        id: "patients",
        label: "New Patient Registrations",
        value: 5,
        previous: 0,
        delta: null,
      },
      {
        id: "providers",
        label: "New Provider Registrations",
        value: 0,
        previous: 0,
        delta: null,
      },
    ]);

    expect(screen.getAllByText("New")).toHaveLength(2);
    expect(screen.getByText("No activity")).toBeInTheDocument();
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
  });

  it("shows actual percentage change when the previous period had registrations", () => {
    renderCard([
      {
        id: "patients",
        label: "New Patient Registrations",
        value: 10,
        previous: 5,
        delta: 1,
      },
    ]);

    expect(screen.getAllByText("+100.0%")).toHaveLength(2);
  });

  it("identifies unavailable comparison data without implying zero growth", () => {
    renderCard([
      {
        id: "patients",
        label: "New Patient Registrations",
        value: 3,
        previous: null,
        delta: null,
      },
    ]);

    expect(screen.getAllByText("No previous-period data")).toHaveLength(2);
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
  });

  it("shows a no-activity state when both periods have zero registrations", () => {
    renderCard([
      {
        id: "patients",
        label: "New Patient Registrations",
        value: 0,
        previous: 0,
        delta: null,
      },
      {
        id: "providers",
        label: "New Provider Registrations",
        value: 0,
        previous: 0,
        delta: null,
      },
    ]);

    expect(
      screen.getByText("No registrations in either period."),
    ).toBeInTheDocument();
    expect(screen.getByText("No activity")).toBeInTheDocument();
  });

  it("does not draw a positive-width bar for a zero-value metric", () => {
    renderCard([
      {
        id: "patients",
        label: "New Patient Registrations",
        value: 0,
        previous: 0,
        delta: null,
      },
      {
        id: "providers",
        label: "New Provider Registrations",
        value: 4,
        previous: 2,
        delta: 1,
      },
    ]);

    const zeroMetricBar = screen.getByRole("img", {
      name: "New Patient Registrations: 0 registrations",
    });
    expect(zeroMetricBar.querySelector("span")).toHaveStyle({ width: "0%" });
  });
});
