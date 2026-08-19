import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { BarChart } from "./BarChart";

describe("BarChart", () => {
  const sampleData = [
    { label: "Jan", value: 120 },
    { label: "Feb", value: 200 },
    { label: "Mar", value: 150 },
  ];

  it("(1) renders a rect element for each data point", () => {
    const { container } = render(<BarChart data={sampleData} />);

    const rects = container.querySelectorAll("rect");
    // Filter to only bar rects (those with fill matching the bar color)
    const barRects = Array.from(rects).filter((rect) => {
      const fill = rect.getAttribute("fill");
      return fill === "#4F46E5";
    });

    expect(barRects).toHaveLength(sampleData.length);
  });

  it("(2) displays axis labels for each data point", () => {
    render(<BarChart data={sampleData} />);

    sampleData.forEach((d) => {
      const labelElements = screen.getAllByText(d.label);
      expect(labelElements.length).toBeGreaterThan(0);
    });
  });

  it("(2) displays y-axis tick labels", () => {
    render(<BarChart data={sampleData} />);

    // The chart generates tick values; at least one tick label should be present
    const tickLabels = screen.getAllByText(/^(0|1|2|3|4|5|6)$/);
    expect(tickLabels.length).toBeGreaterThan(0);
  });

  it("renders an empty state when data is empty", () => {
    render(<BarChart data={[]} />);

    expect(screen.getByText("No data to display")).toBeInTheDocument();
  });
});
