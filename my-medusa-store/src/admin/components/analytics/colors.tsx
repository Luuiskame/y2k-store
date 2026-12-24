/**
 * Chart colors. The series takes the palette's accent (every palette's
 * accent is checked for 4.5:1 against its cards, well over the 3:1 a chart
 * mark needs; see theme/__tests__), with Medusa's blue as the value when no
 * palette is on. The grays for the comparison line are one step off the
 * surfaces in each mode. Green stays green: it means "live", not "brand".
 */
const CHART_COLORS = `
.y2k-analytics {
  --an-series: var(--y2k-accent, #3b82f6);
  --an-context: #8e8e96;
  --an-track: var(--y2k-wash, rgba(59, 130, 246, 0.14));
  --an-live: #0ca30c;
}
.dark .y2k-analytics {
  --an-context: #71717a;
  --an-live: #22c55e;
}
`

/** What the bars and lines of a page read. Its root has to be `y2k-analytics`. */
export const ChartColors = () => <style>{CHART_COLORS}</style>
