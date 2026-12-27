import { createElement as h } from "react";
import { createRoot } from "react-dom/client";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function mountAnalyticsChart(container, data) {
  const root = createRoot(container);
  root.render(
    h(
      ResponsiveContainer,
      { width: "100%", height: "100%" },
      h(
        LineChart,
        { data, margin: { top: 10, right: 16, bottom: 0, left: -20 } },
        h(CartesianGrid, {
          stroke: "var(--border-default)",
          strokeDasharray: "3 3",
          vertical: false,
        }),
        h(XAxis, {
          dataKey: "day",
          tickFormatter: (day) => day.slice(5),
          tickLine: false,
          axisLine: false,
          minTickGap: 24,
        }),
        h(YAxis, { allowDecimals: false, tickLine: false, axisLine: false }),
        h(Tooltip, {
          contentStyle: {
            border: "1px solid var(--border-default)",
            borderRadius: "12px",
            background: "var(--surface-base)",
            color: "var(--text-primary)",
            boxShadow: "0 8px 24px #18251b12",
          },
        }),
        h(Legend, {
          iconType: "circle",
          iconSize: 8,
          wrapperStyle: { paddingTop: "16px" },
        }),
        h(Line, {
          type: "monotone",
          dataKey: "views",
          name: "Үзэлт",
          stroke: "var(--analytics-views, #365d42)",
          strokeWidth: 2.5,
          dot: false,
        }),
        h(Line, {
          type: "monotone",
          dataKey: "saves",
          name: "Хадгалалт",
          stroke: "var(--analytics-saves, #a98257)",
          strokeWidth: 2,
          dot: false,
        }),
        h(Line, {
          type: "monotone",
          dataKey: "inquiries",
          name: "Лавлагаа",
          stroke: "var(--analytics-inquiries, #7b8c83)",
          strokeWidth: 2,
          dot: false,
        }),
      ),
    ),
  );
  return () => root.unmount();
}
