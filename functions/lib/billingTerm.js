// How long a package lasts and how its price is worded. A plan, a request and a
// subscription all carry either `durationDays` or `durationMonths`.
//
// Pure, with no imports: the web app uses this same file (web/src/lib/billingTerm.js),
// so the dates and the wording cannot drift apart.

export const DAY_MS = 86400000;

export const isMonthTerm = (t) => Number(t?.durationMonths) > 0;

/** Only the length fields, never `undefined` ones (Firestore rejects those). */
export function termOf(source) {
  if (isMonthTerm(source)) return { durationMonths: Number(source.durationMonths) };
  return Number(source?.durationDays) > 0 ? { durationDays: Number(source.durationDays) } : {};
}

/** What is copied onto a request and a subscription, so later plan edits change nothing. */
export const termSnapshot = (source) => ({ ...termOf(source), allowanceRefresh: refillsMonthly(source) ? "month" : "period" });

export const refillsMonthly = (t) => isMonthTerm(t) && t.allowanceRefresh === "month";

/** `months` calendar months later in UTC, clamped to the month's last day. */
export function addMonths(ms, months) {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}

export function periodEnd(startMs, term) {
  return isMonthTerm(term) ? addMonths(startMs, Number(term.durationMonths)) : startMs + Number(term.durationDays) * DAY_MS;
}

/** Whole monthly anniversaries of `startMs` passed by `nowMs`. Always counted from the start, so a clamped month does not shift later ones. */
export function monthsElapsed(startMs, nowMs) {
  if (!(nowMs > startMs)) return 0;
  const a = new Date(startMs), b = new Date(nowMs);
  let n = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  if (addMonths(startMs, n) > nowMs) n -= 1;
  return Math.max(0, n);
}

const many = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;

export function describeTerm(t) {
  if (isMonthTerm(t)) return many(Number(t.durationMonths), "month");
  return Number(t?.durationDays) > 0 ? many(Number(t.durationDays), "day") : "";
}

/** "every 6 months", "every month", "for 1 day". */
export function everyTerm(t) {
  if (isMonthTerm(t)) return Number(t.durationMonths) === 1 ? "every month" : `every ${describeTerm(t)}`;
  if (!(Number(t?.durationDays) > 0)) return "";
  return Number(t.durationDays) === 1 ? "for 1 day" : `every ${describeTerm(t)}`;
}

export const money = (amount, currency) => `${currency} ${Number(amount).toLocaleString("en-US")}`;

/** "PKR 7,300 every 6 months". With no known length, just the amount. */
export const priceSentence = (amount, currency, term) => [money(amount, currency), everyTerm(term)].filter(Boolean).join(" ");

/** Rough monthly equivalent of a price that covers several months, else "". */
export function perMonth(amount, currency, term) {
  return Number(term?.durationMonths) > 1 ? `about ${money(Math.round(amount / term.durationMonths), currency)} a month` : "";
}
