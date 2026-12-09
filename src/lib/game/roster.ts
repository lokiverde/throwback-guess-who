import { normalizeEmail } from "./rules.ts";

/**
 * Roster import from a member directory CSV export (Name and Email columns
 * required; Company, Profession and Professional Focus used when present). Only name, email,
 * company, profession and focus are kept. Phones and addresses are dropped
 * on purpose: the game does not need them.
 */

export interface RosterRow {
  name: string;
  email: string;
  company: string;
  profession: string;
  focus: string;
}

export interface Member extends RosterRow {
  id: string;
  token: string;
}

export interface Mint {
  id: () => string;
  token: () => string;
}

/** Small RFC 4180 parser: quoted fields, doubled quotes, CRLF, BOM. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

const PLAUSIBLE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function rowsFromDirectoryCsv(text: string): { rows: RosterRow[]; skipped: string[] } {
  const [header, ...body] = parseCsv(text);
  const col = (name: string) => (header ?? []).findIndex((h) => h.trim().toLowerCase() === name);
  const iName = col("name");
  const iEmail = col("email");
  if (iName < 0 || iEmail < 0) throw new Error("Couldn't find Name and Email columns in that file.");
  const iCompany = col("company");
  const iProfession = col("profession");
  const iFocus = col("professional focus");
  const cell = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");

  const seen = new Set<string>();
  const rows: RosterRow[] = [];
  const skipped: string[] = [];
  for (const r of body) {
    const name = cell(r, iName);
    const email = normalizeEmail(cell(r, iEmail));
    if (!name) continue;
    if (!PLAUSIBLE_EMAIL.test(email) || seen.has(email)) { skipped.push(name); continue; }
    seen.add(email);
    rows.push({ name, email, company: cell(r, iCompany), profession: cell(r, iProfession), focus: cell(r, iFocus) });
  }
  return { rows, skipped };
}

/** New roster from the import. Matching emails keep their id and link. */
export function mergeRoster(existing: readonly Member[], rows: readonly RosterRow[], mint: Mint): Member[] {
  const byEmail = new Map(existing.map((m) => [normalizeEmail(m.email), m]));
  return rows.map((row) => {
    const prior = byEmail.get(normalizeEmail(row.email));
    return { ...row, email: normalizeEmail(row.email), id: prior?.id ?? mint.id(), token: prior?.token ?? mint.token() };
  });
}

/**
 * Adds one late member and leaves everyone else as they are, links and photos
 * included. An email already on the roster returns that member unchanged.
 */
export function addMember(
  existing: readonly Member[],
  row: RosterRow,
  mint: Mint,
): { roster: Member[]; member: Member; added: boolean } {
  const name = row.name.trim();
  const email = normalizeEmail(row.email);
  if (!name) throw new Error("Add the member's name.");
  if (!PLAUSIBLE_EMAIL.test(email)) throw new Error("That email doesn't look right.");
  const prior = existing.find((m) => normalizeEmail(m.email) === email);
  if (prior) return { roster: [...existing], member: prior, added: false };
  const member: Member = {
    name,
    email,
    company: row.company.trim(),
    profession: row.profession.trim(),
    focus: row.focus.trim(),
    id: mint.id(),
    token: mint.token(),
  };
  return { roster: [...existing, member], member, added: true };
}

/** First focus item, skipping the catch-all "Other". */
export function shortFocus(focus: string): string {
  const items = focus.split(";").map((s) => s.trim()).filter((s) => s && s.toLowerCase() !== "other");
  return (items[0] ?? "").slice(0, 60);
}

export function lastName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (parts[parts.length - 1] ?? "").toLowerCase();
}
