"use client";

import React from "react";

export function BrandMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#E8522E" />
      <path
        d="M9 13.5C9 12.1193 10.1193 11 11.5 11H24.5C25.8807 11 27 12.1193 27 13.5V15.35C25.7574 15.6562 24.85 16.7263 24.85 18C24.85 19.2737 25.7574 20.3438 27 20.65V22.5C27 23.8807 25.8807 25 24.5 25H11.5C10.1193 25 9 23.8807 9 22.5V20.65C10.2426 20.3438 11.15 19.2737 11.15 18C11.15 16.7263 10.2426 15.6562 9 15.35V13.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M20.5 13.25V22.75"
        stroke="#E8522E"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeDasharray="2 2.75"
      />
      <circle cx="15" cy="18" r="1.9" fill="#E8522E" />
    </svg>
  );
}
