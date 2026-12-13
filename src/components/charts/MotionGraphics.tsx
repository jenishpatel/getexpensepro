import React, { useId } from 'react';
import { motion } from 'motion/react';

interface HealthGaugeSvgProps {
  score: number;
  size?: number;
}

export const HealthGaugeSvg: React.FC<HealthGaugeSvgProps> = ({ score, size = 76 }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const strokeWidth = 6.5;
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const color =
    clamped >= 80
      ? 'var(--income-color)'
      : clamped >= 60
        ? 'var(--accent)'
        : clamped >= 40
          ? 'var(--warning-color)'
          : 'var(--expense-color)';

  return (
    <div className="health-gauge-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border-color)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - clamped / 100) }}
          transition={{ duration: 0.72, ease: [0.23, 1, 0.32, 1] }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="health-gauge-label tabular-nums">
        <strong>{clamped}</strong>
        <span>/100</span>
      </div>
    </div>
  );
};

interface CashflowSparklineSvgProps {
  values: number[];
  height?: number;
  width?: number;
}

export const CashflowSparklineSvg: React.FC<CashflowSparklineSvgProps> = ({
  values,
  height = 44,
  width = 160
}) => {
  const gradId = useId().replace(/:/g, '');
  const clean = values.length >= 2 ? values : [0, ...values, 0];
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const span = max - min || 1;
  const padY = 5;
  const usableH = height - padY * 2;

  const pts = clean.map((v, idx) => {
    const x = (idx / Math.max(1, clean.length - 1)) * width;
    const y = height - padY - ((v - min) / span) * usableH;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  const last = pts[pts.length - 1];

  return (
    <svg
      className="sparkline-svg"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.26" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <motion.path
        d={linePath}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.75, ease: [0.23, 1, 0.32, 1] }}
      />
      <motion.circle
        cx={last.x}
        cy={last.y}
        r="3.2"
        fill="var(--accent)"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.55, type: 'spring', stiffness: 420, damping: 22 }}
      />
    </svg>
  );
};
