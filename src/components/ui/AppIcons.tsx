
import React from 'react';

type IconProps = { className?: string };

function createIcon(path: React.ReactNode) {
  return function Icon({ className = 'h-5 w-5' }: IconProps) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
        {path}
      </svg>
    );
  };
}

export const CalendarIcon = createIcon(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4" /><path d="M8 3v4" /><path d="M3 10h18" /></>);
export const DashboardIcon = createIcon(<><path d="M3 13h8V3H3z" /><path d="M13 21h8v-6h-8z" /><path d="M13 3h8v8h-8z" /><path d="M3 21h8v-4H3z" /></>);
export const PenIcon = createIcon(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>);
export const SparklesIcon = createIcon(<><path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6Z" /><path d="M5 3v3" /><path d="M3.5 4.5h3" /><path d="M19 16v5" /><path d="M16.5 18.5h5" /></>);
export const FolderIcon = createIcon(<><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" /></>);
export const UsersIcon = createIcon(<><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 8v6" /><path d="M23 11h-6" /></>);
export const RefreshIcon = createIcon(<><path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" /></>);
export const ChevronLeftIcon = createIcon(<path d="m15 18-6-6 6-6" />);
export const ChevronRightIcon = createIcon(<path d="m9 18 6-6-6-6" />);
export const ClockIcon = createIcon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></>);
export const TagIcon = createIcon(<><path d="m20 10-8 8-8-8V4h6Z" /><path d="M7 7h.01" /></>);
export const CheckIcon = createIcon(<path d="m20 6-11 11-5-5" />);
export const TrendIcon = createIcon(<><path d="M3 17 9 11l4 4 8-8" /><path d="M14 7h7v7" /></>);
export const LayoutIcon = createIcon(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /><path d="M9 10h12" /></>);
export const XIcon = createIcon(<><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>);
export const SendIcon = createIcon(<><path d="m22 2-7 20-4-9-9-4Z" /><path d="m22 2-11 11" /></>);
export const AlertCircleIcon = createIcon(<><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></>);
