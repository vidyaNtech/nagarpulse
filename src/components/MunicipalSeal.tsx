"use client";
import { motion } from "framer-motion";

export default function MunicipalSeal() {
  return (
    <motion.div
      className="relative flex items-center justify-center"
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
    >
      {/* Outer ring */}
      <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true">
        <defs>
          <linearGradient id="sealGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="100%" stopColor="#047857" />
          </linearGradient>
        </defs>
        {/* Outer decorative ring */}
        <circle cx="44" cy="44" r="42" fill="none" stroke="rgba(5,150,105,0.4)" strokeWidth="1.5" strokeDasharray="4 3" />
        <circle cx="44" cy="44" r="36" fill="rgba(5,150,105,0.08)" stroke="rgba(5,150,105,0.5)" strokeWidth="1.5" />
        {/* Inner emblem background */}
        <circle cx="44" cy="44" r="28" fill="rgba(5,150,105,0.12)" />
        {/* Ashoka Chakra simplified */}
        {Array.from({ length: 24 }).map((_, i) => (
          <line
            key={i}
            x1="44" y1="22"
            x2="44" y2="30"
            stroke="rgba(5,150,105,0.6)"
            strokeWidth="1"
            transform={`rotate(${i * 15} 44 44)`}
          />
        ))}
        <circle cx="44" cy="44" r="8" fill="none" stroke="rgba(5,150,105,0.6)" strokeWidth="1.5" />
        {/* Pillars */}
        <rect x="38" y="50" width="3" height="12" fill="rgba(5,150,105,0.5)" rx="1" />
        <rect x="43" y="50" width="3" height="12" fill="rgba(5,150,105,0.5)" rx="1" />
        <rect x="48" y="50" width="3" height="12" fill="rgba(5,150,105,0.5)" rx="1" />
        {/* Capital top */}
        <rect x="36" y="47" width="17" height="3" fill="rgba(5,150,105,0.6)" rx="1.5" />
        {/* Star above */}
        <polygon
          points="44,26 45.2,29.6 49,29.6 46,31.8 47.2,35.4 44,33.2 40.8,35.4 42,31.8 39,29.6 42.8,29.6"
          fill="rgba(5,150,105,0.7)"
        />
        {/* Text arc placeholder */}
        <text
          x="44" y="44"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize="4.5"
          fontWeight="700"
          fill="rgba(5,150,105,0.5)"
          fontFamily="Inter, sans-serif"
          letterSpacing="0.5"
        >
        </text>
      </svg>
    </motion.div>
  );
}
