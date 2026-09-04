'use client';

import React, { useState } from 'react';
import { TelemetryMetric } from '@slatebase/db';

export interface TelemetryChartProps {
  metrics: TelemetryMetric[];
  type?: 'requests' | 'cpu' | 'memory' | 'connections';
  height?: number;
}

export const TelemetryChart: React.FC<TelemetryChartProps> = ({
  metrics,
  type = 'requests',
  height = 160,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!metrics || metrics.length === 0) {
    return (
      <div className="h-40 flex items-center justify-center text-xs text-zinc-500 font-mono">
        Waiting for incoming telemetry stream...
      </div>
    );
  }

  // Extract values based on metric type
  const values = metrics.map((m) => {
    switch (type) {
      case 'requests':
        return m.requestsPerSecond;
      case 'cpu':
        return m.cpuPercent;
      case 'memory':
        return m.memoryMb;
      case 'connections':
        return m.activeConnections;
      default:
        return m.requestsPerSecond;
    }
  });

  const min = Math.min(...values);
  const max = Math.max(...values, min + 1);
  const width = 600;
  const padding = 20;

  // Generate SVG path points
  const points = values.map((val, idx) => {
    const x = padding + (idx / (values.length - 1)) * (width - 2 * padding);
    const y = height - padding - ((val - min) / (max - min)) * (height - 2 * padding);
    return { x, y, val, time: metrics[idx].timestamp };
  });

  const pathD = points.reduce((acc, pt, idx) => {
    return idx === 0 ? `M ${pt.x},${pt.y}` : `${acc} L ${pt.x},${pt.y}`;
  }, '');

  const areaD = `${pathD} L ${points[points.length - 1].x},${height} L ${points[0].x},${height} Z`;

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1];

  const colorConfig = {
    requests: { stroke: '#4F46E5', fill: 'rgba(79, 70, 229, 0.15)', unit: 'req/s' },
    cpu: { stroke: '#0EA5A0', fill: 'rgba(14, 165, 160, 0.15)', unit: '%' },
    memory: { stroke: '#8B5CF6', fill: 'rgba(139, 92, 246, 0.15)', unit: 'MB' },
    connections: { stroke: '#10B981', fill: 'rgba(16, 185, 129, 0.15)', unit: 'conns' },
  }[type];

  return (
    <div className="w-full relative select-none">
      {/* Current Metric Counter Display */}
      <div className="flex items-baseline justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-2xl font-bold font-mono text-white tracking-tight">
            {activePoint?.val.toLocaleString()}
          </span>
          <span className="text-xs text-zinc-400 font-mono">{colorConfig.unit}</span>
        </div>
        <span className="text-[11px] text-zinc-500 font-mono">
          {new Date(activePoint?.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>

      {/* SVG Canvas */}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id={`grad-${type}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={colorConfig.stroke} stopOpacity="0.35" />
            <stop offset="100%" stopColor={colorConfig.stroke} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0.25, 0.5, 0.75].map((factor) => {
          const y = height - padding - factor * (height - 2 * padding);
          return (
            <line
              key={factor}
              x1={padding}
              y1={y}
              x2={width - padding}
              y2={y}
              stroke="rgba(255,255,255,0.05)"
              strokeDasharray="4 4"
            />
          );
        })}

        {/* Area fill */}
        <path d={areaD} fill={`url(#grad-${type})`} />

        {/* Sparkline curve */}
        <path
          d={pathD}
          fill="none"
          stroke={colorConfig.stroke}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Interactive hover points */}
        {points.map((pt, idx) => (
          <circle
            key={idx}
            cx={pt.x}
            cy={pt.y}
            r={hoveredIdx === idx ? 5 : 2}
            className="transition-all cursor-pointer"
            fill={hoveredIdx === idx ? '#FFFFFF' : colorConfig.stroke}
            onMouseEnter={() => setHoveredIdx(idx)}
          />
        ))}
      </svg>
    </div>
  );
};
