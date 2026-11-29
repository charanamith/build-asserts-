/**
 * Shared formatting + business-rule helpers.
 *
 * These are used by BOTH the mock API and the UI, so the numbers shown on
 * screen always match what the real backend will compute later.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Rental duration in days, counting both the start and the end date
 * (equipment is billed for every day it sits on site).
 *
 *   2026-03-01 -> 2026-03-01  = 1 day
 *   2026-03-01 -> 2026-03-05  = 5 days
 *
 * Matches the backend formula: Total Cost = Daily Price x Rental Days.
 */
export function calcRentalDays(startDate, endDate) {
  if (!startDate || !endDate) return 0;
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 0;
  if (e < s) return 0;
  return Math.floor((e - s) / DAY_MS) + 1;
}

/** Total Cost = Daily Price x Rental Days. */
export function calcTotalCost(dailyPrice, rentalDays) {
  const price = Number(dailyPrice) || 0;
  const days = Number(rentalDays) || 0;
  return Math.round(price * days * 100) / 100;
}

export function formatCurrency(value, withSymbol = true) {
  const n = Number(value) || 0;
  const s = n.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return withSymbol ? `₹${s}` : s;
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Today as YYYY-MM-DD, for <input type="date"> defaults. */
export function todayISO(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * DAY_MS);
  return d.toISOString().slice(0, 10);
}

/**
 * Maps a domain status to a badge colour class.
 * Unknown values fall back to a neutral slate badge.
 */
export function badgeClass(status) {
  const map = {
    // equipment
    AVAILABLE: 'badge-green',
    RESERVED: 'badge-amber',
    DISPATCHED: 'badge-purple',
    MAINTENANCE: 'badge-red',
    // contractor
    ACTIVE: 'badge-green',
    INACTIVE: 'badge-slate',
    SUSPENDED: 'badge-red',
    // rental
    ONGOING: 'badge-blue',
    COMPLETED: 'badge-green',
    CANCELLED: 'badge-red',
    // dispatch
    PENDING: 'badge-amber',
    APPROVED: 'badge-blue',
    IN_TRANSIT: 'badge-purple',
    DELIVERED: 'badge-green',
    RETURNED: 'badge-green',
  };
  return `badge ${map[status] || 'badge-slate'}`;
}

export function titleCase(value) {
  if (!value) return '';
  return String(value)
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
