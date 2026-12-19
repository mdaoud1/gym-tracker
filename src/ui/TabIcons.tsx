// Tab bar icons: inline SVG line icons (no icon dependency), drawn in the current text colour.
import type { ReactNode } from 'react'

function Icon({ children, className = 'h-6 w-6' }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function ClockIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icon>
  )
}

export function DumbbellIcon() {
  return (
    <Icon>
      <rect x="4.5" y="7" width="3.5" height="10" rx="1" />
      <rect x="16" y="7" width="3.5" height="10" rx="1" />
      <path d="M8 12h8M2.5 12h2M19.5 12h2" />
    </Icon>
  )
}

export function PlusIcon() {
  return (
    <Icon className="h-6 w-6">
      <path d="M12 5v14M5 12h14" strokeWidth={2.5} />
    </Icon>
  )
}

/** A clipboard with lines: the training plan. */
export function ClipboardIcon() {
  return (
    <Icon>
      <rect x="5" y="4.5" width="14" height="16.5" rx="2" />
      <rect x="9" y="3" width="6" height="3" rx="1" />
      <path d="M8.5 11h7M8.5 14.5h7M8.5 18h4" />
    </Icon>
  )
}

/** A bathroom scale: body weight. */
export function ScaleIcon() {
  return (
    <Icon>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M7.5 10.5a4.5 4.5 0 0 1 9 0z" />
      <path d="M12 10.5l1.5-2.5" />
    </Icon>
  )
}

/** A stopwatch: a workout is under way. */
export function StopwatchIcon() {
  return (
    <Icon>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M10 2.5h4M12 2.5v3.5M12 13.5V10M18.5 6.5l1.5-1.5" />
    </Icon>
  )
}
