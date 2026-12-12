import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCountdown(deadlineIso: string | null, rawDeadline: string | null): {
  label: string;
  expired: boolean;
  urgent: boolean;
  unknown: boolean;
} {
  if (!deadlineIso) {
    if (rawDeadline) {
      return { label: rawDeadline, expired: false, urgent: false, unknown: false };
    }
    return { label: 'Deadline Unknown', expired: false, urgent: false, unknown: true };
  }
  const diffMs = Date.parse(deadlineIso) - Date.now();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffMs < 0) {
    return { label: `Expired (${Math.abs(diffDays)}d ago)`, expired: true, urgent: false, unknown: false };
  }
  if (diffDays === 0) {
    return { label: 'Due Today', expired: false, urgent: true, unknown: false };
  }
  if (diffDays <= 7) {
    return { label: `${diffDays}d left`, expired: false, urgent: true, unknown: false };
  }
  return { label: `${diffDays}d left`, expired: false, urgent: false, unknown: false };
}

export function formatRelativeDate(iso: string): string {
  const diff = Date.now() - Date.parse(iso);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString();
}
