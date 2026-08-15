import React from "react";

export interface ChartDataPoint {
  label: string;
  value: number;
}

export interface BarChartProps {
  data: ChartDataPoint[];
  width?: number;
  height?: number;
  color?: string;
}

export function BarChart({
  data,
  width = 600,
  height = 300,
  color = "#4F46E5",
}: BarChartProps): React.ReactElement {
  if (data.length === 0) {
    return (
      <svg width={width} height={height} role="img" aria-label="Empty chart">
        <text x={width / 2} y={height / 2} textAnchor="middle" fill="#6B7280" fontSize="14">
          No data to display
        </text>
      </svg>
    );
  }

  const padding = { top: 40, right: 20, bottom: 60, left: 60 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxValue = Math.max(...data.map((d) => d.value));

  // Generate ~5 nice tick values
  const tickCount = 5;
  const tickStep = maxValue === 0 ? 1 : Math.ceil(maxValue / tickCount);
  const ticks: number[] = [];
  for (let i = 0; i <= tickCount; i++) {
    ticks.push(i * tickStep);
  }
  const yMax = ticks[ticks.length - 1] || 1;

  const barGap = 8;
  const barWidth = chartWidth / data.length - barGap;

  const xScale = (index: number): number => {
    return padding.left + index * (chartWidth / data.length) + barGap / 2;
  };

  const yScale = (value: number): number => {
    return padding.top + chartHeight - (value / yMax) * chartHeight;
  };

  return (
    <svg width={width} height={height} role="img" aria-label="Bar chart">
      {/* Background */}
      <rect x={0} y={0} width={width} height={height} fill="#FFFFFF" />

      {/* Y-axis grid lines and labels */}
      {ticks.map((tick) => {
        const y = yScale(tick);
        return (
          <g key={tick}>
            <line
              x1={padding.left}
              y1={y}
              x2={width - padding.right}
              y2={y}
              stroke="#E5E7EB"
              strokeWidth={1}
            />
            <text
              x={padding.left - 8}
              y={y}
              textAnchor="end"
              dominantBaseline="middle"
              fill="#6B7280"
              fontSize="12"
            >
              {tick}
            </text>
          </g>
        );
      })}

      {/* Y-axis line */}
      <line
        x1={padding.left}
        y1={padding.top}
        x2={padding.left}
        y2={padding.top + chartHeight}
        stroke="#9CA3AF"
        strokeWidth={1}
      />

      {/* X-axis line */}
      <line
        x1={padding.left}
        y1={padding.top + chartHeight}
        x2={width - padding.right}
        y2={padding.top + chartHeight}
        stroke="#9CA3AF"
        strokeWidth={1}
      />

      {/* Bars */}
      {data.map((d, i) => {
        const x = xScale(i);
        const barHeight = chartHeight - (d.value / yMax) * chartHeight;
        const y = yScale(d.value);
        return (
          <g key={`${d.label}-${i}`}>
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              fill={color}
              rx={2}
              ry={2}
            />
            {/* Value label on top of bar */}
            <text
              x={x + barWidth / 2}
              y={y - 6}
              textAnchor="middle"
              fill="#374151"
              fontSize="12"
              fontWeight="600"
            >
              {d.value}
            </text>
            {/* X-axis label */}
            <text
              x={x + barWidth / 2}
              y={padding.top + chartHeight + 16}
              textAnchor="middle"
              fill="#374151"
              fontSize="12"
            >
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default BarChart;
