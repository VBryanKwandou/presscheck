"use client";

import React from "react";

export function PresscheckLogo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill="var(--ink)"
        />
        <circle
          cx="16"
          cy="16"
          r="10.5"
          stroke="var(--bg)"
          strokeWidth="1.25"
        />
        <circle
          cx="16"
          cy="16"
          r="6.25"
          stroke="var(--ink-muted)"
          strokeWidth="0.9"
          strokeDasharray="2 2"
        />
        <circle cx="16" cy="16" r="2.2" fill="var(--accent)" />
        <path
          d="M16 3.5V7M16 25V28.5M3.5 16H7M25 16H28.5"
          stroke="var(--accent)"
          strokeWidth="1.5"
          strokeLinecap="square"
        />
      </svg>
      <span className="text-base font-semibold tracking-tight text-[var(--ink)]">
        Presscheck
      </span>
    </span>
  );
}
