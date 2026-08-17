import React from 'react';

interface SparklineProps {
  data: number[];
  width?: number;
  height?: number;
  strokeColor?: string;
  fillColorStart?: string;
  fillColorEnd?: string;
  strokeWidth?: number;
}

export const Sparkline: React.FC<SparklineProps> = ({
  data,
  width = 110,
  height = 36,
  strokeColor = '#10B981', // emerald-500
  fillColorStart = '#E6F4EA', // soft emerald container
  fillColorEnd = '#FFFFFF',
  strokeWidth = 2,
}) => {
  if (!data || data.length < 2) {
    // If no sufficient data points, draw a subtle flat line
    data = [10, 10, 10, 10];
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min === 0 ? 1 : max - min;

  // Normalize points to SVG viewBox [0, width] and [2, height - 2] for padding
  const padding = 3;
  const points = data.map((val, idx) => {
    const x = (idx / (data.length - 1)) * width;
    const y = height - padding - ((val - min) / range) * (height - padding * 2);
    return { x, y };
  });

  // Calculate SVG line path using quadratic bezier curves for smoothness
  let pathD = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];
    const xc = (current.x + next.x) / 2;
    const yc = (current.y + next.y) / 2;
    pathD += ` Q ${current.x} ${current.y}, ${xc} ${yc}`;
    // Link to the final point elegantly
    if (i === points.length - 2) {
      pathD += ` T ${next.x} ${next.y}`;
    }
  }

  // Create the closed shape for gradient filling
  const areaD = `${pathD} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`;

  // Create unique ID for gradient definitions
  const gradientId = `sparkline-gradient-${Math.random().toString(36).substr(2, 9)}`;

  return (
    <div className="relative inline-block overflow-hidden" style={{ width, height }} title="منحنى التغير البياني لمؤشرات اليوم">
      <svg width={width} height={height} className="overflow-visible" viewBox={`0 0 ${width} ${height}`}>
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={fillColorStart} stopOpacity={0.4} />
            <stop offset="100%" stopColor={fillColorEnd} stopOpacity={0.0} />
          </linearGradient>
        </defs>

        {/* Shaded Area Under Curve */}
        <path d={areaD} fill={`url(#${gradientId})`} stroke="none" />

        {/* Trend Line */}
        <path
          d={pathD}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

      </svg>
      
      {/* Pulsing Hotspot on Final Point (Placed OUTSIDE <svg> for valid HTML and optimal layout performance) */}
      <span className="absolute" style={{ left: points[points.length - 1].x, top: points[points.length - 1].y, transform: 'translate(-50%, -50%)' }}>
        <span className="relative flex h-1.5 w-1.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: strokeColor }}></span>
          <span className="relative inline-flex rounded-full h-1.5 w-1.5" style={{ backgroundColor: strokeColor }}></span>
        </span>
      </span>
    </div>
  );
};
