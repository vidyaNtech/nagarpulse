"use client";
import { motion } from "framer-motion";

// Road line component with draw-on animation via strokeDashoffset
function AnimatedLine({
  x1, y1, x2, y2, delay, opacity = "0.18", strokeWidth = 2,
}: {
  x1: number; y1: number; x2: number; y2: number;
  delay: number; opacity?: string; strokeWidth?: number;
}) {
  const len = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
  return (
    <motion.line
      x1={x1} y1={y1} x2={x2} y2={y2}
      stroke={`rgba(148,163,184,${opacity})`}
      strokeWidth={strokeWidth}
      strokeDasharray={len}
      initial={{ strokeDashoffset: len }}
      animate={{ strokeDashoffset: 0 }}
      transition={{ duration: 1.5, delay, ease: "easeInOut" }}
    />
  );
}

export default function CityWireframe() {
  const roads = [
    { x1: 0, y1: 350, x2: 500, y2: 350, delay: 0.3, opacity: "0.18" },
    { x1: 250, y1: 0, x2: 250, y2: 700, delay: 0.5, opacity: "0.18" },
    { x1: 0, y1: 175, x2: 500, y2: 175, delay: 0.7, opacity: "0.1" },
    { x1: 0, y1: 525, x2: 500, y2: 525, delay: 0.9, opacity: "0.1" },
    { x1: 125, y1: 0, x2: 125, y2: 700, delay: 1.1, opacity: "0.1" },
    { x1: 375, y1: 0, x2: 375, y2: 700, delay: 1.3, opacity: "0.1" },
  ];

  const buildings = [
    [30, 480, 50, 90], [90, 500, 45, 70], [150, 460, 55, 110],
    [215, 440, 60, 130], [285, 460, 55, 110], [350, 490, 45, 80],
    [405, 470, 55, 100], [460, 490, 40, 70],
    [30, 280, 50, 90], [90, 260, 55, 110], [150, 240, 60, 130],
    [215, 220, 65, 150], [285, 240, 60, 130], [350, 260, 55, 110],
    [405, 280, 50, 90], [460, 300, 45, 70],
  ];

  return (
    <svg
      className="absolute inset-0 w-full h-full opacity-100"
      viewBox="0 0 500 700"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path
            d="M 40 0 L 0 0 0 40"
            fill="none"
            stroke="rgba(148,163,184,0.1)"
            strokeWidth="0.5"
          />
        </pattern>
      </defs>
      <rect width="500" height="700" fill="url(#grid)" />

      {/* Animated roads */}
      {roads.map((r, i) => (
        <AnimatedLine key={i} {...r} />
      ))}

      {/* Buildings */}
      {buildings.map(([x, y, w, h], i) => (
        <motion.rect
          key={i}
          x={x} y={y - h} width={w} height={h}
          fill="none"
          stroke="rgba(148,163,184,0.2)"
          strokeWidth="1"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.8 + 0.06 * i }}
        />
      ))}

      {/* Ward boundary */}
      <motion.polygon
        points="100,150 400,150 420,400 380,560 120,560 80,400"
        fill="none"
        stroke="rgba(5,150,105,0.25)"
        strokeWidth="1.5"
        strokeDasharray="8 4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 1.5 }}
      />

      {/* Center pulse */}
      <motion.circle
        cx="250" cy="350" r="6"
        fill="#059669"
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 2, repeat: Infinity }}
      />
      <motion.circle
        cx="250" cy="350" r="6"
        fill="none"
        stroke="#059669"
        strokeWidth="1.5"
        animate={{ r: [6, 22], opacity: [0.7, 0] }}
        transition={{ duration: 2, repeat: Infinity }}
      />
      <motion.circle
        cx="250" cy="350" r="6"
        fill="none"
        stroke="#059669"
        strokeWidth="1"
        animate={{ r: [6, 32], opacity: [0.4, 0] }}
        transition={{ duration: 2, delay: 0.5, repeat: Infinity }}
      />
    </svg>
  );
}
