// The source registry (handoff §15). URLs are the landing pages the handoff lists. Locators in
// items name chapters and sections; every entry stays unverified until a reviewer checks the
// locator against the cited revision and records the date.
import type { Source } from "../engine/types.ts";

export const SOURCES: Source[] = [
  {
    id: "SRC-ACS",
    issuer: "FAA",
    title: "Private Pilot – Airplane Airman Certification Standards (FAA-S-ACS-6C)",
    url: "https://www.faa.gov/training_testing/testing/acs",
    revision: "FAA-S-ACS-6C (confirm applicability at release)",
    verified: false,
    note: "Objectives cite task-level codes. Element-level codes need verification."
  },
  {
    id: "SRC-CFR61",
    issuer: "eCFR",
    title: "14 CFR Part 61 (§61.105, §61.107, §61.109)",
    url: "https://www.ecfr.gov/current/title-14/chapter-I/subchapter-D/part-61",
    revision: "current",
    verified: false
  },
  {
    id: "SRC-CFR91",
    issuer: "eCFR",
    title: "14 CFR Part 91, General Operating and Flight Rules",
    url: "https://www.ecfr.gov/current/title-14/chapter-I/subchapter-F/part-91",
    revision: "current",
    verified: false
  },
  {
    id: "SRC-CFR1",
    issuer: "eCFR",
    title: "14 CFR Part 1, Definitions and Abbreviations",
    url: "https://www.ecfr.gov/current/title-14/chapter-I/subchapter-A/part-1",
    revision: "current",
    verified: false
  },
  {
    id: "SRC-PHAK",
    issuer: "FAA",
    title: "Pilot's Handbook of Aeronautical Knowledge",
    url: "https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak",
    revision: "current edition (confirm at release)",
    verified: false
  },
  {
    id: "SRC-AFH",
    issuer: "FAA",
    title: "Airplane Flying Handbook",
    url: "https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook",
    revision: "current edition (confirm at release)",
    verified: false
  },
  {
    id: "SRC-WXH",
    issuer: "FAA",
    title: "Aviation Weather Handbook and other FAA aviation handbooks",
    url: "https://www.faa.gov/regulations_policies/handbooks_manuals/aviation",
    revision: "current edition (confirm at release)",
    verified: false
  },
  {
    id: "SRC-AIM",
    issuer: "FAA",
    title: "Aeronautical Information Manual",
    url: "https://www.faa.gov/air_traffic/publications/atpubs/aim_html/",
    revision: "current (confirm at release)",
    verified: false
  },
  {
    id: "SRC-CAROL",
    issuer: "NTSB",
    title: "CAROL: official investigation and docket search",
    url: "https://my.ntsb.gov/",
    verified: false,
    note: "Prefer final reports; label preliminary findings."
  },
  {
    id: "SRC-ASRS",
    issuer: "NASA",
    title: "Aviation Safety Reporting System database",
    url: "https://asrs.arc.nasa.gov/search/database.html",
    verified: false,
    note: "Voluntary, de-identified, self-reported; not independently validated."
  },
  {
    id: "SRC-AOPA",
    issuer: "AOPA Air Safety Institute",
    title: "Training and safety resources",
    url: "https://www.aopa.org/training-and-safety",
    verified: false,
    note: "Supplemental. No partnership is assumed."
  }
];
