// Offline tests for the role drafts: finding the company entry, reading a posting, the draft issue and its checks,
// and writing into a data file, and the pages the posting check reads as gone. No network. Run: npm run test-roles

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { companies } from "../data/companies.ts";
import type { Company } from "../data/types.ts";
import { early, jobId, lastNightFirst, postingKey, techTitle, type Found } from "../lib/boards.ts";
import { addSkip, addSource, editRole, insertEntry, markReviewed, removeRole } from "../lib/dataFile.ts";
import { autoRole, listedIn, morningIssue, postingLanguage, tickedIn } from "../lib/autoRole.ts";
import { placeOf, titlePlace } from "../lib/places.ts";
import { greenhouseTitle, isPart, readBoard, workdayPathPlace } from "../lib/readBoard.ts";
import { patientLane, type Asked } from "../lib/patientLane.ts";
import { jobRefs, srLink } from "../lib/sameJob.ts";
import { closedNote } from "../lib/closedPosting.ts";
import { checkRole, datesIn, draftsFor, entryInCountry, fieldOf, htmlToText, kindOf, matchCompanies, pickNew, readPosting, readRoleIssue } from "../lib/roleDraft.ts";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const today = "2026-11-18";

const optiver = [
  { slug: "optiver", name: "Optiver", city: "Amsterdam" },
  { slug: "optiver-london", name: "Optiver", city: "London" },
];
const found = (over: Partial<Found>): Found => ({
  board: "greenhouse:optiver",
  spec: { ats: "greenhouse", board: "optiver" },
  companies: optiver,
  company: "Optiver",
  title: "Software Engineer Intern",
  url: "https://job-boards.greenhouse.io/optiver/jobs/7000000001",
  location: "Amsterdam, Netherlands",
  ref: "7000000001",
  posted: "2026-11-10",
  tech: true,
  ...over,
});

// a company entry to test against, without touching the real data
const fake: Company = {
  slug: "testco",
  name: "TestCo",
  country: "NL",
  city: "Delft",
  careersUrl: "https://example.com/careers",
  roles: [
    {
      title: "Existing Internship",
      kind: "Internship",
      field: "Software",
      status: "open",
      applications: "Open",
      start: "2027",
      eligibility: "Students",
      process: "CV, two interviews",
      reapply: "Not stated",
      source: "https://example.com/jobs/1",
      checked: today,
    },
  ],
  process: [],
  reapply: "Not stated",
  pay: [],
  reports: [],
  sources: [],
};
const all = [...companies, fake];

test("titles: early-career words, not Internal or International", () => {
  assert.ok(early.test("Software Engineering Intern (2027 Start)"));
  assert.ok(early.test("Werkstudent Softwareentwicklung"));
  assert.ok(!early.test("Internal Audit Manager"));
  assert.ok(!early.test("Director, International Tax Planning"));
  assert.equal(jobId("https://job-boards.greenhouse.io/imc/jobs/4945420101"), "4945420101");
  // Goldman's campus site and its Oracle board name the same job by the same number
  assert.equal(jobId("https://higher.gs.com/roles/175426"), "175426");
  assert.equal(jobId("https://hdpc.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/LateralHiring/job/175426"), "175426");
});

test("titles: Dutch and German compounds count as early-career", () => {
  for (const t of [
    "Afstudeerstage Data & AI",
    "Afstudeeropdracht Embedded Software",
    "Afstudeerder Software Engineering",
    "Meewerkstage Software Developer",
    "Onderzoeksstage Machine Learning",
    "Stageopdracht Data Engineering",
    "Scriptieonderzoek Cyber Security",
    "Masterproef: AI voor predictief onderhoud",
    "Graduation Assignment Embedded Software",
    "Graduation: Software for autonomous vehicles",
    "Pflichtpraktikum Softwareentwicklung (m/w/d)",
    "Praxissemester Embedded Systems",
    "Bachelorarbeit im Bereich Machine Learning",
    "Abschlussarbeiten Softwareentwicklung",
    "Werkstudierende Data Engineering (m/w/d)",
  ])
    assert.ok(early.test(t), t);
  for (const t of [
    "Backstage Engineer",
    "Multistage Amplifier Design Engineer",
    "Senior Software Engineer",
    "Upstage Platform Developer",
    "Stagecoach Data Analyst",
  ])
    assert.ok(!early.test(t), t);
  // the tech check still decides after that
  assert.ok(techTitle("Afstudeerstage Data & AI"));
  assert.ok(techTitle("Meewerkstage Software Developer"));
});

test("tech titles: a loose tech word next to another field is not a draft", () => {
  // closed drafts from November 2026
  for (const t of [
    "Simulation von Druckpulsationen in Axialkolbenpumpen",
    "Internship in Modeling and Simulation of Heat Pump Systems",
    "Customer Supply Chain & Analytics Intern",
    "Maintenance Analytics & Reliability Engineering Intern",
    "(Physical) Security Specialist Intern - 2027 Internship",
    "Praktikum im Bereich Werkslogistik Informationsfluss - remote möglich",
  ])
    assert.equal(techTitle(t), false, t);
  // went on the list
  for (const t of [
    "STAGE 2027 – IA & Machine Learning : Données techniques de maintenance (H/F)",
    "Internship / Working Student – Physics Simulation for Medical Soft-Body Modeling (f/m/x)",
    "Working Student - Tech",
    "Simulation CEM de cartes électroniques (H/F)",
    "Security Research",
    "Graduate Infrastructure Solutions Engineer 2027",
    "Junior IT Systems& Automation Intern MI",
    "Analyst | Engineering | Dallas",
  ])
    assert.equal(techTitle(t), true, t);
  assert.equal(techTitle("Marketing Intern"), false);
});

test("tech titles: C++, Linux, site reliability and French titles", () => {
  // left out on the night of 8 December 2026
  for (const t of [
    "Linux Kernel Engineering Intern",
    "2027 – Placement Year Internship, Networks Site Reliability Engineer",
    "Stage - Ingénieur(e) SysOps - Digital Platform Services - Biot",
    "Stage - Développeur/ se C++ Qt - Mise en place de fonctionnalités dans le produit BOREADES - Défense & Sécurité - Toulon",
    "Stage Développeur.se C# - Services Financiers - Strasbourg",
    "Stage - Développeur(se) Full Stack - Energie & Télécom - Nantes",
    "Stage - Ingénieur Full Stack - Services Financiers - Nantes",
    "Ingénieur Intégration Logiciel UWB Radar (H/F) – Stage",
    "Ingénieur(e) électronique (H/F) – Stage",
    "Ingénieur automatisation tests Electronique (H/F) - Stage",
    "Ingénieur(e) en intelligence artificielle embarquée (H/F) – Stage",
    "Stage - Ingénieur(e) Développement d’Applications pour la Surveillance de l’Espace - Spatial - Toulouse",
    "Stage – Sécurisation d'une plateforme de traitement de données Kubernetes - Spatial - Toulouse",
    "Stage Ingénieur/e IA – Reinforcement Learning - Défense & Sécurité - Aix-en-Provence",
    // chip design, left out on the night of 9 December 2026
    "Analog Design Engineering Intern",
    "Mixed Signal Design Engineer Intern",
    "Werkstudent*in im Bereich Tape-Out Engineering",
    "Stage Ingénieur : Conception Numérique IP et Circuit Intégrés (F/H)",
    "Stage Ingénieur :  Vérification d’architectures d’interconnexion pour SoC automobiles (F/H)",
    // radio, radar, networks, German and French data and development words, left out on the night of 10 December 2026
    "System Dev Engineer Internship 2027",
    "FY27 Intern - Radio Interface Design Engineer Intern – 5G/6G Systems - 6 months, Italy",
    "FY27 Intern - Modem System Test - QCT, 6 months, Sulzbach - Germany",
    "FY27 Intern – Automated Driving Functions - 6 months, Munich, Germany",
    "Stage Ingénieur RF (H/F)",
    "Ingénieur Localisation IR-UWB — Radar & ToF - Stage (H/F)",
    "Core Network Engineer Intern",
    "Internet Measurement Research Intern - BGP Research Team",
    // chip layout, signal integrity and integration platforms, left out on the night of 13 December 2026
    "Analog Layout Intern",
    // formal methods, microcontrollers, power IC design and MBSE, left out on the night of 16 December 2026
    "Formal Methods Research and Development, Summer Internship",
    "STAGE - Test et Development STM32 ADC F/H",
    "Master Thesis - Design and Development of a High-Power, High-Frequency Hybrid Switched-Capacitor Converter",
    "Pflichtpraktikum Model Based Systems Engineering",
    "Electro-optical Signal Integrity Intern",
    "System Integration (Mulesoft) Internship Program (He/She/They)",
    "Praktikum - Optoelektronik & digitale Signalverarbeitung",
    "Praktikum - System-Test bzw. System-Integration von High Performance Computern",
    "Praktikum im Bereich industrielle Bildverarbeitung, Datenanalyse und KI",
    "Werkstudent im Bereich Entwicklung Webanwendung im Projektmanagement Umfeld (w/m/div.)",
    "Stage - Intégration et valorisation de données temps réel dans Crimson pour la gestion des opérations de sécurité civile - Défense & Sécurité - Toulouse",
    "Stage - Ingénieur/ Développement - Défense & Sécurité - Aix-en-Provence",
    "Stage : Ingénieur/e Système – Défense & Sécurité - Le Plessis-Robinson",
    "Stage : Ingénieur/e plateforme IP V6 – Défense & Sécurité - Le Plessis-Robinson",
    "Stage Ingénieur(e) Urbanisation SI - DSI - Annecy",
    // databases, cryptography, photonics, hardware-in-the-loop and research titles, left out up to 26 December 2026
    "Working Student - Query Engine / Database Systems",
    "Cryptography Intern",
    "Internship - Robust and Stable Evidence Retrieval in Retrieval-Augmented Generation",
    "Applied Scientist (Internship), EMEA",
    "FY27 Intern - V&M HW  - 3 - 6  months, Cambridge",
    "STAGE - Validation de la carte mère HIL F/H",
    "Internship - High-speed III-V/Si photonic subsystems",
    "Service Automation Intern",
    "Analog IC Designer Intern",
    "Layout Designer Intern",
    "FY27 Graduate Field Applications Engineer",
    "Product Applications Intern",
    "FY27 Intern - Artificial Intelligence Internship: PhD Student Level, Barcelona",
    "Internship in GenAI Knowledge Assistant for Engineering",
    "Low Code Engineering Intern (f/m/x)",
    "Internship - Short-Circuit Measurements on GaN Transistors (f/m/div)",
    "Product Validation Long Distance Ranging Intern",
    "Internship Integrated high-speed circuits design",
    "Industrial Placement Antenna Engineer",
    "Graduate Microwave Engineer",
    "Graduate Solutions Architect (French speaker)",
    "Working Student for Smart Analog Product Definition",
    "Praktikum Manufacturing Engineering Schwerpunkt Robotik in Zürich (m/w/x)",
    "2027 Development Operations Engineering Graduate",
    // on the list already
    "SoC Physical Design Intern (m/f/d)",
    "STAGE – Ingénieur logiciel (F/H)",
    "Site Reliability Engineer Graduate: 2027",
  ])
    assert.equal(techTitle(t), true, t);
  for (const t of [
    "Stage - SEO : Contenu & recherche IA (x/f/m) - janvier 2027",
    "Stage - IA / Contract Management - Défense et Sécurité - Le Plessis Robinson/Rungis",
    "Stage - Consultant Développement durable – Impact environnemental & financier de l’IA - Colomiers",
    "Stage - PMO / Gestion de Contrats - Défense & Sécurité - Le Plessis Robinson / Rungis",
    "Stage - Business Analyst /Tests - Services Publics - Toulouse",
    "Analyst - IAM Operations",
    // a technician's training, business analysis, consulting and sales stay out
    "Ausbildung Elektroniker*in für Geräte & Systeme 2027",
    "Stage - Business Analyst - Energie & Telecom - Nantes",
    "Stage Conseil - Transformation Digitale - Télécom - IDF",
    "Shell Assessed Internship Programme 2027 - Commercial – Germany",
    "Stage - Juriste protection des données personnelles",
    "Stage - Consultant(e) Développement durable",
    // designers of other things
    "Industrial Design Internship",
    "Product Designer, Internship",
    "UI Designer Assistant – Stage 6 mois – The Crew Motorfest (F/H/NB)",
  ])
    assert.equal(techTitle(t), false, t);
});

test("tech titles: SW for software and compilers in the plural", () => {
  // STMicroelectronics in Italy, and Jane Street's tools and compilers internship
  for (const t of [
    "Internship - SW Application Engineer",
    "Internship - Secure Sw Designer",
    "Internship - SW-based gadgets for protected PQC",
    "Tools & Compilers Research and Development, Summer Internship",
  ])
    assert.equal(techTitle(t), true, t);
  // only SW as a word of its own
  for (const t of ["Swiss Graduate Programme - Marketing", "Sweden Sales Internship", "Stage - Swap & Trading Desk Assistant"]) assert.equal(techTitle(t), false, t);
  assert.equal(fieldOf("Tools & Compilers Research and Development, Summer Internship"), "Software");
});

test("Greenhouse titles: the employment type goes after a title that doesn't say intern or grad", () => {
  const type = (value: string) => [{ name: "Duration", value: "Permanent" }, { name: "Employment Type", value }];
  // Jane Street writes only the job in the title
  assert.equal(greenhouseTitle("Linux Engineer", type("Summer Internship")), "Linux Engineer, Summer Internship");
  assert.equal(greenhouseTitle("Linux Engineer", type("Full-Time: New Grad")), "Linux Engineer, Full-Time New Grad");
  // the way the list already has its roles, so they still match by title
  assert.equal(greenhouseTitle("Software Engineer", type("Summer Internship")), "Software Engineer, Summer Internship");
  assert.equal(greenhouseTitle("Hardware Engineer (FPGA/ASIC)", type("Full-Time: New Grad")), "Hardware Engineer (FPGA/ASIC), Full-Time New Grad");
  // experienced jobs, titles that say it already and boards without the field stay as they are
  assert.equal(greenhouseTitle("Linux Engineer", type("Full-Time: Experienced")), "Linux Engineer");
  assert.equal(greenhouseTitle("Linux Engineer", type("Internal Transfer")), "Linux Engineer");
  assert.equal(greenhouseTitle("Software Engineering Intern", type("Summer Internship")), "Software Engineering Intern");
  assert.equal(greenhouseTitle("Linux Engineer", null), "Linux Engineer");
  assert.equal(greenhouseTitle("Linux Engineer", undefined), "Linux Engineer");
  assert.ok(early.test(greenhouseTitle("Quantitative Trader", type("Full-Time: New Grad"))));
});

test("early titles: grads in the plural", () => {
  // Hudson River Trading
  assert.ok(early.test("Electronic Trading Operations Engineer - 2026/2027 Grads"));
  assert.ok(early.test("Software Engineer (C++ or Python) – 2027 Grads"));
  assert.ok(!early.test("Gradsoft Platform Engineer"));
});

test("the boards the last night didn't read go first, in that night's order", () => {
  const boards: [string, number][] = [["a", 1], ["b", 2], ["c", 3], ["d", 4], ["e", 5]];
  const keys = (l: [string, number][]) => l.map(([k]) => k).join(",");
  assert.equal(keys(lastNightFirst(boards, ["d", "b"])), "d,b,a,c,e");
  // a board that isn't there any more is left out, and twice in the list counts once
  assert.equal(keys(lastNightFirst(boards, ["x", "e", "e"])), "e,a,b,c,d");
  assert.equal(keys(lastNightFirst(boards, [])), "a,b,c,d,e");
  // the boards themselves stay as they were
  assert.equal(keys(boards), "a,b,c,d,e");
});

test("company entry by city", () => {
  assert.deepEqual(matchCompanies(found({})).matched.map((c) => c.slug), ["optiver"]);
  assert.deepEqual(matchCompanies(found({ location: "London; Amsterdam" })).matched.map((c) => c.slug), ["optiver", "optiver-london"]);
  assert.deepEqual(matchCompanies(found({ location: "Chicago, IL" })).matched, []);
  const arm = [{ slug: "arm", name: "Arm", city: "Cambridge" }];
  assert.deepEqual(matchCompanies(found({ companies: arm, location: "Cambridge, MA" })).matched, [], "Cambridge in Massachusetts is not Cambridge");
  assert.deepEqual(matchCompanies(found({ companies: arm, location: "Cambridge, UK" })).matched.map((c) => c.slug), ["arm"]);
  const munich = [{ slug: "x", name: "X", city: "Munich" }];
  assert.equal(matchCompanies(found({ companies: munich, location: "München, Bayern" })).matched.length, 1);
  // the city only in the title
  assert.deepEqual(matchCompanies(found({ location: "In-Office", title: "Software Intern, London" })).matched.map((c) => c.slug), ["optiver-london"]);
  // nothing to go on, one entry: a guess
  const one = matchCompanies(found({ companies: [optiver[0]], location: "3 Locations" }));
  assert.equal(one.guess, true);
  assert.equal(one.matched.length, 1);
  // nothing to go on, two entries: no guess
  assert.equal(matchCompanies(found({ location: "3 Locations" })).matched.length, 0);
});

test("kind and field from the title", () => {
  assert.equal(kindOf("Software Engineer Internship (2027 Start)"), "Internship");
  assert.equal(kindOf("Graduate Software Engineer"), "Graduate");
  assert.equal(kindOf("Masterarbeit im Bereich KI"), "Thesis");
  assert.equal(kindOf("Werkstudent Data"), "Internship");
  assert.equal(kindOf("Internship: AI Tool Development (non-thesis)"), "Internship");
  assert.equal(kindOf("Something else"), "");
  assert.equal(fieldOf("Quantitative Research Intern"), "Quant");
  assert.equal(fieldOf("FPGA Engineer Intern"), "Hardware and embedded");
  assert.equal(fieldOf("Machine Learning Intern"), "Data and AI");
  assert.equal(fieldOf("Software Engineer Intern"), "Software");
  assert.equal(fieldOf("Graduate Programme"), "Other tech");
  assert.equal(fieldOf("Stage - Développeur(se) Full Stack - Energie & Télécom - Nantes"), "Software");
  assert.equal(fieldOf("Stage - Conception et développement d'une passerelle DDS-Web en C++ et d'une bibliothèque JavaScript associée"), "Software");
  assert.equal(fieldOf("Ingénieur(e) électronique (H/F) – Stage"), "Hardware and embedded");
  assert.equal(fieldOf("Stage Ingénieur : Conception Numérique IP et Circuit Intégrés (F/H)"), "Hardware and embedded");
  assert.equal(fieldOf("Stage Ingénieur/e IA – Reinforcement Learning - Défense & Sécurité"), "Data and AI");
});

test("dates with a year only, and never a day and month that can be swapped", () => {
  assert.deepEqual(datesIn("Apply by 29 November 2026."), ["2026-11-29"]);
  assert.deepEqual(datesIn("The deadline is November 29th, 2026"), ["2026-11-29"]);
  assert.deepEqual(datesIn("Bewerbungsschluss: 15. Januar 2027"), ["2027-01-15"]);
  assert.deepEqual(datesIn("Closing date 03/04/2027"), []);
  assert.deepEqual(datesIn("Closing date 31/01/2027"), ["2027-01-31"]);
  assert.deepEqual(datesIn("Deadline 31 February 2027"), []);
  // without a year: only with today, and then the first such day from today on
  assert.deepEqual(datesIn("Application deadline: Midnight 29 th November"), []);
  assert.deepEqual(datesIn("Application deadline: Midnight 29 th November", "2026-11-20"), ["2026-11-29"]);
  assert.deepEqual(datesIn("Application deadline: Midnight 29th November We encourage you to apply early", "2026-11-20"), ["2026-11-29"]);
  assert.deepEqual(datesIn("Applications close January 15", "2026-11-20"), ["2027-01-15"]);
  assert.deepEqual(datesIn("Apply by 29 November 2026.", "2026-11-20"), ["2026-11-29"]);
  assert.equal(readPosting("Start date: June 2027\nApplication deadline: Midnight 29 th November", "Intern", "2026-11-20").closes, "2026-11-29");
  // when the internship ends is not when applications close (Adobe London, November 2026)
  assert.equal(readPosting("Starting date: From February 2027\nEnd date: No later than 30 November 2027", "Intern", "2026-11-24").closes, "");
  assert.deepEqual(datesIn("Apply by 29 November"), []);
});

test("reading a posting", () => {
  const text = [
    "About the role",
    "This is a 10-week internship in our Amsterdam office, starting in June 2027.",
    "We aim to respond within 2 weeks.",
    "Applications close on 15 January 2027.",
    "What we're looking for",
    "- Penultimate-year student in Computer Science",
    "- Good at C++ or Python",
    "Our process",
    "The process is an online test, then two interviews.",
  ].join("\n");
  const p = readPosting(text, "Software Engineer Intern");
  assert.equal(p.duration, "10 weeks");
  assert.equal(p.closes, "2027-01-15");
  assert.equal(p.start, "June 2027");
  assert.equal(p.rolling, false);
  assert.deepEqual(p.quotes.find((q) => q.head === "Eligibility")?.lines, ["Penultimate-year student in Computer Science", "Good at C++ or Python"]);
  assert.ok(p.quotes.find((q) => q.head === "Process"));
  // two different lengths: no value, only the lines
  assert.equal(readPosting("Internships last 10 weeks or 12 weeks, your choice.", "Intern").duration, "");
  assert.equal(readPosting("A 10 week internship.\nThe placement is 6 months.", "Intern").duration, "");
  // the start year in the title
  assert.equal(readPosting("", "Software Engineer Internship (2027 Start)").start, "2027");
  assert.equal(readPosting("We review applications on a rolling basis.", "Intern").rolling, true);
});

test("Greenhouse sends HTML inside entities", () => {
  assert.equal(htmlToText("&lt;h2&gt;About&lt;/h2&gt;&lt;ul&gt;&lt;li&gt;C++ &amp;amp; Python&lt;/li&gt;&lt;/ul&gt;"), "About\n- C++ & Python");
});

test("a draft goes round: issue body, read back, blocked until checked", () => {
  const f = found({ companies: [{ slug: "testco", name: "TestCo", city: "Delft" }], location: "Delft, Netherlands", url: "https://example.com/jobs/2" });
  const [d] = draftsFor(f, "A 12 week internship.\nApply by 1 December 2026.", all, today);
  assert.equal(d.slug, "testco");
  assert.equal(d.key, `${postingKey(f)}@testco`);
  assert.ok(d.body.includes(`<!-- role-key: ${d.key} -->`));
  const r = readRoleIssue(d.body);
  assert.equal(r.slug, "testco");
  assert.equal(r.kind, "Internship (check)");
  assert.equal(r.duration, "12 weeks (check)");
  assert.equal(r.closes, "2026-12-01 (check)");
  assert.equal(r.applications, "Closes 1 Dec 2026 (check)");
  assert.equal(r.process, "CV, two interviews (check)", "taken from the other internship at the same company");
  const first = checkRole(r, all, today);
  assert.equal(first.role, null);
  assert.ok(first.blockers.some((b) => b.includes("(check)")));
  assert.ok(first.blockers.some((b) => b.includes("eligibility")));

  // what a person does: take the (check) away, write the eligibility
  const body = d.body
    .replaceAll(" (check)", "")
    .replace("### Eligibility\n\n_No response_", "### Eligibility\n\nMaster students in CS")
    .replace("### Start\n\n_No response_", "### Start\n\nNot stated");
  const ok = checkRole(readRoleIssue(body), all, today);
  assert.deepEqual(ok.blockers, []);
  assert.deepEqual(Object.keys(ok.role!), ["title", "kind", "field", "status", "applications", "closes", "start", "duration", "eligibility", "process", "reapply", "source", "checked"]);
  assert.equal(ok.role!.start, "Not stated");
});

test("checks that block", () => {
  const f = found({ companies: [{ slug: "testco", name: "TestCo", city: "Delft" }], location: "Delft", url: "https://example.com/jobs/3" });
  const clean = draftsFor(f, "", all, today)[0]
    .body.replaceAll(" (check)", "")
    .replace("### Eligibility\n\n_No response_", "### Eligibility\n\nStudents")
    .replace("### Start\n\n_No response_", "### Start\n\nNot stated");
  assert.deepEqual(checkRole(readRoleIssue(clean), all, today).blockers, []);
  const blocked = (body: string) => checkRole(readRoleIssue(body), all, today).blockers.join(" | ");
  assert.match(blocked(clean.replace("Students", "Students — any year")), /em dash/);
  assert.match(blocked(clean.replace("### Closes\n\n_No response_", "### Closes\n\n2026-11-01")), /has passed/);
  assert.match(blocked(clean.replace("### Closes\n\n_No response_", "### Closes\n\n2026-02-30")), /real date/);
  assert.match(blocked(clean.replace("### Kind\n\nInternship", "### Kind\n\nInternships")), /Kind "Internships"/);
  assert.match(blocked(clean.replaceAll("https://example.com/jobs/3", "https://example.com/jobs/1")), /already on the list/);
  assert.match(blocked(clean.replace("Software Engineer Intern", "Existing Internship")), /already has a role called/);
  assert.match(blocked(clean.replaceAll("https://example.com/jobs/3", "http://example.com/jobs/3")), /not an https link/);
  assert.match(blocked(clean.replace("Students", "x".repeat(401))), /eligibility is 401 characters/);
  const warned = checkRole(readRoleIssue(clean.replace("Students", "Passionate students who thrive")), all, today);
  assert.deepEqual(warned.blockers, []);
  assert.ok(warned.warnings.length > 0);
});

test("a city that has no entry yet can't be published", () => {
  const f = found({ location: "Berlin, Germany", url: "https://example.com/jobs/4" });
  const [d] = draftsFor(f, "", all, today);
  assert.equal(d.slug, "");
  assert.ok(d.key.endsWith("@new"));
  assert.match(d.issueTitle, /Optiver, Berlin, Germany/);
  assert.match(checkRole(readRoleIssue(d.body), all, today).blockers.join(" "), /isn't on the list yet/);
});

test("never twice: an earlier issue, open or closed, or the same role under a new posting id", () => {
  const a = found({});
  const [d] = draftsFor(a, "", all, today);
  assert.equal(pickNew([a], "").length, 1);
  assert.equal(pickNew([a], d.body).length, 0, "same posting");
  const repost = found({ url: "https://job-boards.greenhouse.io/optiver/jobs/7000000002", ref: "7000000002" });
  assert.equal(pickNew([repost], d.body).length, 0, "same title, same city, new id");
  assert.equal(pickNew([a, repost], "").length, 1, "both on one night");
  assert.equal(pickNew([found({ tech: false })], "").length, 0, "not tech");
  // entries on the list first, then the newest
  const order = pickNew(
    [found({ location: "Berlin", url: "u1", title: "A Intern" }), found({ posted: "2026-11-01", url: "u2", title: "B Intern" }), found({ posted: "2026-11-15", url: "u3", title: "C Intern" })],
    "",
  ).map((p) => p.f.url);
  assert.deepEqual(order, ["u3", "u2", "u1"]);
});

test("writing into a data file: role on top, link in the sources, reports still work", () => {
  // a Windows checkout has CRLF; the bot works on Linux checkouts with LF
  const text = readFileSync(join(dataDir, "nl.ts"), "utf8").replace(/\r\n/g, "\n");
  const role = { title: "New Role", kind: "Internship", field: "Software", status: "open", applications: "Open", start: "2027", eligibility: "Students", process: "CV", reapply: "Not stated", source: "https://example.com/new", checked: today };
  const withRole = insertEntry(text, "optiver", "roles", role)!;
  assert.ok(withRole.includes(`slug: "optiver",`));
  const at = withRole.indexOf(`slug: "optiver",`);
  assert.ok(withRole.indexOf('    roles: [\n      {\n        title: "New Role",', at) > at, "first in the list, same indent as the rest");
  const withSource = addSource(withRole, "optiver", role.source, today);
  const next = withSource.indexOf("\n    slug: ", at + 1);
  const block = withSource.slice(at, next);
  assert.ok(block.includes(`      { url: "https://example.com/new", checked: "${today}" },\n    ],`));
  assert.equal(addSource(withSource, "optiver", role.source, today), withSource, "not twice");
  assert.equal(insertEntry(text, "not-a-slug", "roles", role), null);
  const withReport = insertEntry(text, "optiver", "reports", { role: "X", applied: "May 2026", timeline: ["a"], outcome: "Offer" })!;
  assert.ok(withReport.length > text.length);
  // nothing else in the file moved
  assert.equal(withSource.replace(/      \{\n        title: "New Role",[\s\S]*?\n      \},\n/, "").replace(`\n      { url: "https://example.com/new", checked: "${today}" },`, ""), text);
});


// ---------- a role in another city, and roles that go on by themselves ----------

const testco = [{ slug: "testco", name: "TestCo", city: "Delft" }];
const atTestco = (over: Partial<Found>) => found({ board: "greenhouse:testco", companies: testco, company: "TestCo", url: "https://job-boards.greenhouse.io/testco/jobs/7100000001", location: "Delft, Netherlands", ...over });
const english =
  "About the role. You will join our team and work with engineers on the software that runs our systems. We are looking for students who like to build things and learn fast. You will write code, test it and ship it with the team. This is a six month internship for students in computer science or a related field. Apply by 1 December 2026 with your CV.";

test("the place in a location line", () => {
  assert.deepEqual(placeOf("Munich, Bavaria, Germany"), { city: "Munich", country: "DE" });
  assert.deepEqual(placeOf("Berlin, BE, Germany"), { city: "Berlin", country: "DE" });
  assert.deepEqual(placeOf("London; London"), { city: "London", country: "GB" });
  assert.equal(placeOf("Cambridge, MA"), null, "Cambridge in the US");
  assert.equal(placeOf("Cambridge, MA, USA"), null);
  assert.equal(placeOf("3 Locations"), null);
  assert.equal(placeOf("Amsterdam, Netherlands; Paris, France"), null, "two countries");
});

test("no entry for the city: the same company's entry in that country, with the city", () => {
  const near = entryInCountry(atTestco({ location: "Rotterdam, Netherlands" }), all);
  assert.equal(near?.entry.slug, "testco");
  assert.equal(near?.place.city, "Rotterdam");
  assert.equal(entryInCountry(atTestco({ location: "Paris, France" }), all), null, "not in another country");
});

test("a draft for another city goes in with that city", () => {
  const [d] = draftsFor(atTestco({ location: "Rotterdam, Netherlands" }), english, all, today);
  assert.equal(d.slug, "testco");
  assert.match(d.body, /### City\n\nRotterdam, NL/);
  const filled = d.body
    .replaceAll(" (check)", "")
    .replace("### Eligibility\n\n_No response_", "### Eligibility\n\nStudents")
    .replace("### Start\n\n_No response_", "### Start\n\n2027");
  const r = readRoleIssue(filled);
  const c = checkRole(r, all, today);
  assert.deepEqual(c.blockers, []);
  assert.equal(c.role?.city, "Rotterdam");
  assert.equal(c.role?.country, undefined, "same country as the entry");
  const paris = checkRole({ ...r, city: "Paris, FR" }, all, today);
  assert.ok(paris.blockers.some((b) => b.includes("is in NL")), "another country is blocked");
  assert.ok(checkRole({ ...r, city: "Rotterdam" }, all, today).blockers.some((b) => b.includes("country code")));
});

test("roles that go on by themselves", () => {
  const ok = autoRole(atTestco({ title: "Software Engineering Intern" }), english, all, today);
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.equal(ok.slug, "testco");
    assert.equal(ok.role.kind, "Internship");
    assert.equal(ok.role.closes, "2026-12-01");
    assert.equal(ok.role.applications, "Closes 1 Dec 2026");
    assert.equal(ok.role.auto, true);
    assert.equal(ok.role.city, undefined);
    assert.equal(ok.role.eligibility, "");
    assert.equal(ok.role.workRights, undefined);
  }
  const near = autoRole(atTestco({ title: "Data Engineering Intern", location: "Rotterdam, Netherlands" }), english, all, today);
  assert.ok(near.ok && near.role.city === "Rotterdam");

  const why = (over: Partial<Found>, text = english, list = all, skip?: Set<string>) => {
    const a = autoRole(atTestco(over), text, list, today, skip);
    return a.ok ? "ok" : a.why;
  };
  assert.equal(why({ title: "Senior Software Engineer Intern" }), "senior title");
  assert.equal(why({ title: "Marketing Data Intern" }), "not a tech job");
  assert.equal(why({ title: "Data Center Technician Intern" }), "not a tech job");
  assert.equal(why({ title: "Business Developer Intern" }), "not a tech job");
  // Goldman Sachs names the division in the title
  assert.notEqual(why({ title: "2027 | EMEA | Paris | FICC and Equities (Sales and Trading) Quantitative Strats | Seasonal/Off Cycle Internship" }), "not a tech job");
  assert.notEqual(why({ title: "2027 | EMEA | The Hague | Engineering | Seasonal/Off Cycle Internship" }), "title not plainly tech");
  assert.equal(why({ title: "2027 | EMEA | Paris | FICC and Equities (Sales and Trading) | Summer Analyst" }), "not a tech job");
  assert.equal(why({ title: "Ausbildung Fachinformatiker Anwendungsentwicklung" }), "junior or apprenticeship");
  assert.equal(why({ title: "Alternance : Apprenti(e) Ingénieur AI & Automation for Project Execution" }), "junior or apprenticeship");
  assert.equal(why({ title: "Stage-Tesi Quantum" }), "title not plainly tech");
  // a consultancy's tech roles: "Consultant" with a plain tech word is fine, on its own it isn't
  assert.equal(why({ title: "Graduate Consultant - Software Engineering - 2027" }), "ok");
  assert.equal(why({ title: "Summer Internship - Cyber / AI Consultant - 2027" }), "ok");
  assert.equal(why({ title: "Graduate Consultant - Strategy - 2027" }), "not a tech job");
  // security compliance and governance work is advice on rules, not engineering
  assert.equal(why({ title: "Stage - Consultant(e) Conformité Réglementaire Cybersécurité - Toulouse" }), "not a tech job");
  assert.equal(why({ title: "Stage : Consultant/e Cybersécurité GRC - Défense & Sécurité" }), "not a tech job");
  // taken off in the morning check of 8 December 2026: recruiting and strategy, in French
  assert.equal(why({ title: "Stage Chargé/e de recrutement IT" }), "not a tech job");
  assert.equal(why({ title: "Stage - Consultant(e) Stratégie - Cybersécurité" }), "not a tech job");
  assert.equal(why({ title: "Software Engineer" }), "kind not clear from the title");
  assert.equal(why({ title: "Software Engineering Intern", location: "Paris, France" }), "no entry in that country");
  assert.equal(why({ title: "Software Engineering Intern", location: "3 Locations" }), "no city given");
  assert.equal(why({ title: "Software Engineering Intern" }, ""), "posting couldn't be read");
  assert.equal(why({ title: "Software Engineering Intern" }, english + " You have 3+ years of experience in C++."), "asks for years of experience");
  assert.equal(why({ title: "Software Engineering Intern" }, english.replace("1 December 2026", "1 November 2026")), "deadline has passed");
  assert.equal(why({ title: "Software Engineering Intern" }, english, all, new Set([atTestco({}).url])), "on the skip list");
  const taken = [...companies, { ...fake, roles: [{ ...fake.roles[0], title: "Software Engineering Intern" }] }];
  assert.equal(why({ title: "Software Engineering Intern" }, english, taken), "same title already there");
  // the same title, but that role is closed: the company put it up again under a new link
  const closedTaken = [...companies, { ...fake, roles: [{ ...fake.roles[0], title: "Software Engineering Intern", status: "closed" as const }] }];
  assert.equal(why({ title: "Software Engineering Intern" }, english, closedTaken), "ok");
  const onList = [...companies, { ...fake, roles: [{ ...fake.roles[0], source: atTestco({}).url }] }];
  assert.equal(why({ title: "Software Engineering Intern" }, english, onList), "already on the list");

  const rights = autoRole(atTestco({ title: "Software Engineering Intern" }), english + " You must have the right to work in the Netherlands.", all, today);
  assert.ok(rights.ok && rights.role.workRights === true);
});

test("the language a posting is in", () => {
  assert.equal(postingLanguage(english), "");
  const german =
    "Was dich erwartet: Du arbeitest mit unserem Team an der Software für unsere Systeme. Du entwickelst neue Funktionen und testest sie mit der Hardware. Was du mitbringst: Du studierst Informatik oder ein vergleichbares Fach und hast Freude an der Arbeit im Team. Wir bieten dir eine spannende Aufgabe und die Möglichkeit, bei uns zu lernen. Bewirb dich jetzt mit deinem Lebenslauf und deinem Zeugnis bei uns.";
  assert.equal(postingLanguage(german), "German");
  assert.equal(postingLanguage("Kurz."), "", "too short to tell");
});

test("the morning issue: tick a role and it is read back", () => {
  const a = autoRole(atTestco({ title: "Software Engineering Intern" }), english, all, today);
  assert.ok(a.ok);
  if (!a.ok) return;
  const body = morningIssue([{ slug: a.slug, name: "TestCo", city: "Delft", role: a.role }], today);
  assert.match(body, /<!-- auto-roles: 2026-11-18 -->/);
  assert.match(body, /### TestCo, Delft/);
  assert.ok(!body.includes("—"), "no em dash");
  assert.deepEqual(tickedIn(body), [], "nothing ticked yet");
  assert.deepEqual(tickedIn(body.replace("- [ ]", "- [x]")), [a.role.source]);
  assert.deepEqual(listedIn(body), [a.role.source]);
  assert.deepEqual(listedIn(body.replace("- [ ]", "- [x]")), [a.role.source], "ticked or not");
});

test("the morning check marks the roles it kept", () => {
  const text = readFileSync(join(dataDir, "nl.ts"), "utf8").replace(/\r\n/g, "\n");
  const role = { title: "Auto Role", kind: "Internship", field: "Software", status: "open", applications: "Open", start: "", eligibility: "", process: "", reapply: "", source: "https://example.com/auto", checked: today, auto: true };
  const withRole = insertEntry(text, "optiver", "roles", role)!;
  const kept = markReviewed(withRole, role.source, "2026-11-19")!;
  assert.equal(kept, withRole.replace("        auto: true,\n", '        auto: true,\n        reviewed: "2026-11-19",\n'));
  assert.equal(markReviewed(kept, role.source, "2026-11-20"), kept, "the first day stays");
  assert.equal(markReviewed(text, role.source, "2026-11-19"), null, "not in this file");
  // a role a person filled in has no auto line: nothing to mark
  const byHand = insertEntry(text, "optiver", "roles", { ...role, auto: undefined })!;
  assert.equal(markReviewed(byHand, role.source, "2026-11-19"), null);
});

test("taking a role out of a data file, changing one, and the skip list", () => {
  const text = readFileSync(join(dataDir, "nl.ts"), "utf8").replace(/\r\n/g, "\n");
  const role = { title: "Auto Role", kind: "Internship", field: "Software", status: "open", applications: "Open", start: "", eligibility: "", process: "", reapply: "", source: "https://example.com/auto", checked: today, auto: true };
  const withRole = insertEntry(text, "optiver", "roles", role)!;
  assert.ok(withRole.includes("        auto: true,"));
  assert.equal(removeRole(withRole, role.source), text, "back to how it was");
  assert.equal(removeRole(text, role.source), null);
  const edited = editRole(withRole, role.source, (b) => b.replace("        auto: true,\n", ""))!;
  assert.equal(edited, withRole.replace("        auto: true,\n", ""));
  assert.equal(editRole(text, role.source, (b) => b), null);
  const skipText = readFileSync(join(dataDir, "skip.ts"), "utf8").replace(/\r\n/g, "\n");
  const withSkip = addSkip(skipText, role.source, "Taken off");
  assert.ok(withSkip.includes(`  { url: "https://example.com/auto", why: "Taken off" },\n];`));
  assert.equal(addSkip(withSkip, role.source, "Again"), withSkip, "not twice");
});

test("one job posted in two languages: same reference number, same job", async () => {
  assert.deepEqual(srLink("https://jobs.smartrecruiters.com/BoschGroup/744000159835435-internship-in-mems"), { board: "BoschGroup", id: "744000159835435" });
  assert.equal(srLink("https://job-boards.greenhouse.io/optiver/jobs/7000000001"), null);
  const numbers: Record<string, string> = { "744000159835435": "REF299524I", "744000159058604": "REF299524I", "744000100000001": "REF1" };
  const asked: string[] = [];
  const refOf = async (_board: string, id: string) => (asked.push(id), numbers[id] ?? "");
  const listed = { ...fake, roles: [{ ...fake.roles[0], source: "https://jobs.smartrecruiters.com/BoschGroup/744000159835435" }] };
  const refs = jobRefs([listed], refOf);
  const sr = (ref: string) => found({ board: "smartrecruiters:BoschGroup", spec: { ats: "smartrecruiters", board: "BoschGroup" }, ref, url: `https://jobs.smartrecruiters.com/BoschGroup/${ref}` });
  assert.equal(await refs.key(found({})), "", "only SmartRecruiters has the number");
  assert.equal(asked.length, 0, "and nothing is read for other boards");
  const german = await refs.key(sr("744000159058604"));
  assert.equal(german, "boschgroup#REF299524I");
  assert.equal(await refs.listed(german), true, "the English one is on the list");
  assert.equal(await refs.listed(await refs.key(sr("744000100000001"))), false);
  assert.equal(await refs.key(sr("744000199999999")), "", "no number, no key");
  assert.equal(await refs.listed(""), false);
});

test("a place from the link or the title when the board's location says nothing", () => {
  assert.equal(workdayPathPlace("/job/Warsaw/Software-Engineering-Intern_R00350001"), "Warsaw, Poland");
  assert.equal(workdayPathPlace("/job/Lodz/Data-Intern_R00350002"), "Lodz, Poland");
  assert.equal(workdayPathPlace("/job/Assago-Via-del-Mulino-11a/Cloud-Transformation-Internship_R00355331"), "Assago, Italy");
  assert.equal(workdayPathPlace("/job/Multiple-Locations/Intern_R1"), "");
  assert.equal(workdayPathPlace("/job/Remote/Intern_R1"), "");
  assert.equal(workdayPathPlace(""), "");
  assert.equal(workdayPathPlace(undefined), "");
  assert.equal(titlePlace("Software Engineer Intern (2027) - London, UK"), "London, UK");
  assert.equal(titlePlace("Software Engineer Intern (2027)"), "");
  assert.equal(titlePlace("Graduate Consultant - Software Engineering - 2027"), "");
  assert.deepEqual(placeOf(titlePlace("Software Engineer Intern (2027) - London, UK")), { city: "London", country: "GB" });
});

test("a posting page that says the job is gone, and one that doesn't", () => {
  // trimmed from the real pages on 13 December 2026
  const sf = (shell: string, job: string) =>
    `<html><head><title>Intern in the Electrical Department Job Details | ESA</title></head><body>
     <div class="jobDisplayShell" itemscope="itemscope"${shell}><div class="jobDisplay"><div class="content">
     <div class="jobTitle">
     </div>
     <div class="job">${job}</div><div class="clear clearfix"></div></div></div></div></body></html>`;
  const esa = "https://jobs.esa.int/job/Noordwijk-Intern-in-the-Electrical-Department-Flight-Software-Section/1452880433/";
  const klm = "https://vacancy.klm.com/KLM/job/Schiphol-Oost-Internship-Computer-Science/1377065357/";
  assert.equal(
    closedNote(sf("", `      \n<p><strong>There are currently no open position matching your search</strong></p>\n`), esa),
    'SuccessFactors page says "There are currently no open position matching your search"',
  );
  assert.equal(closedNote(sf("", `<p><strong>Sorry, this position has been filled.</strong></p>`), klm), 'SuccessFactors page says "Sorry, this position has been filled."');
  assert.equal(
    closedNote(sf("", `\n<p class="jobErrMsg"><strong>You can't view this job because it's not available at this time.</strong></p>\n`), "https://jobs.bmwgroup.com/job/x/196152-en_US/"),
    `SuccessFactors page says "You can't view this job because it's not available at this time."`,
  );
  assert.equal(closedNote(sf("", `<p><strong>Lo sentimos, esta publicación ha expirado.</strong></p>`), "https://jobs.telefonica.com/job/x/1454849733/"), 'SuccessFactors page says "Lo sentimos, esta publicación ha expirado."');
  // a live SuccessFactors posting: the block is a JobPosting and holds the description
  const live = `<span itemprop="description"><p><strong>About the role</strong></p><p>You will work on flight software.</p></span>`;
  assert.equal(closedNote(sf(` itemtype="http://schema.org/JobPosting"`, live), esa), null);
  assert.equal(closedNote(sf(` itemtype="http://schema.org/JobPosting"`, `<p><strong>Sorry, this position has been filled.</strong></p>`), esa), null, "a JobPosting is live");
  assert.equal(closedNote(sf("", live), esa), null, "more than one bold line is a description");
  // the words alone, in a cookie banner, a footer or a list of other jobs, are no sign
  const noise = `<html><body><h1>Software Engineering Intern</h1><div class="cookie">Sorry, this position has been filled. These cookies have expired.</div>
    <div class="similar"><p><strong>Sorry, this position has been filled.</strong></p></div>
    <footer>This position is no longer active. Helaas, iemand anders was je nét voor. This program is no longer active.</footer></body></html>`;
  for (const u of [esa, klm, "https://www.werkenbijachmea.nl/vacatures/x", "https://morganstanley.tal.net/vx/candidate/so/pm/1/pl/1/opp/1", "https://careers.huaweirc.ch/jobs/1-x"])
    assert.equal(closedNote(noise, u), null, u);

  // Teamtailor: the heading stays, the text goes
  const tt = (h2: string) =>
    `<div><h1 class="font-company-header mb-64">Huawei Research Centre – Competition Talent Program</h1>\n<h2 class="font-company-header text-2xl">\n  ${h2}\n</h2>\n<p class="text-lg">Either the position was filled, or the ad has expired.</p></div>`;
  assert.equal(closedNote(tt("This position is no longer active"), "https://careers.huaweirc.ch/jobs/7996042-x"), 'Teamtailor page says "This position is no longer active"');
  assert.equal(closedNote(tt("About the role"), "https://careers.huaweirc.ch/jobs/8484415-x"), null);

  // Achmea: the job's heading is swapped for a banner, but only on werkenbijachmea.nl
  const achmea = `<div class="headings"><h1 class="heading heading-one text-align-left " tabindex="120">Maar er zijn meer kansen!</h1><h2 class="heading heading-two text-align-left " tabindex="121">Helaas, iemand anders was je nét voor. </h2></div>`;
  const achmeaUrl = "https://www.werkenbijachmea.nl/vacatures/it-management-trainee-apeldoorn-a0wqs00000dyhyriaj";
  assert.equal(closedNote(achmea, achmeaUrl), 'Achmea page says "Helaas, iemand anders was je nét voor."');
  assert.equal(closedNote(achmea, "https://example.com/vacatures/x"), null);
  assert.equal(closedNote(`<h1 class="heading">Data Governance &amp; Compliance Specialist</h1><a>Solliciteer direct</a>`, achmeaUrl), null);

  // Oleeo at Morgan Stanley: the apply button is swapped for a line
  const ms = "https://morganstanley.tal.net/vx/candidate/so/pm/1/pl/1/opp/21636";
  assert.equal(
    closedNote(`</form></div><p><span style="font-size: 18px;"><strong>This program is no longer active.</strong></span></p>`, ms),
    'Oleeo page says "This program is no longer active."',
  );
  assert.equal(closedNote(`</form></div><a class="btn">Apply</a>`, ms), null);

  // Mercedes-Benz sends a gone posting to a page with this heading
  const merc = "https://group.mercedes-benz.com/karriere/jobsuche/nicht-mehr-verfuegbar/";
  assert.equal(
    closedNote(`<h1 class="wb-type-heading-l width-40" style="margin: 0;" >Die gewählte Stellenanzeige wurde nicht gefunden.</h1>`, merc),
    'Mercedes-Benz page says "Die gewählte Stellenanzeige wurde nicht gefunden."',
  );
  assert.equal(closedNote(`<h1>Praktikant*in Data Analytics &amp; AI</h1>`, "https://jobs.mercedes-benz.com/en/x"), null);
  assert.equal(closedNote("", "not a link"), null);
});

/** A lane on a clock of its own: asking takes 25 seconds, and `answer` says what a board gives at that minute. */
async function lane(boards: string[], minutes: number, answer: (board: string, minute: number, time: number) => Asked) {
  let now = 0;
  const calls: [string, number][] = [];
  const times = new Map<string, number>();
  const left = await patientLane(boards, {
    ask: async (b) => {
      calls.push([b, now / 60_000]);
      times.set(b, (times.get(b) ?? 0) + 1);
      const a = answer(b, now / 60_000, times.get(b)!);
      now += 25_000;
      return a;
    },
    sleep: async (ms) => void (now += ms),
    timeLeft: () => minutes * 60_000 - now,
  });
  return { left, calls, end: now / 60_000 };
}
const whole: Asked = { got: "all", limited: false };
const shut: Asked = { got: "nothing", limited: true };

test("Workday lane: quiet after a 429, and every board is read once the job board answers again", async () => {
  const r = await lane(["a", "b", "c"], 45, (_, minute) => (minute < 9 ? shut : whole));
  assert.deepEqual(r.left, { part: [], nothing: [], unread: [] });
  // 1, 2, 4 and 4 minutes of nothing at all, instead of a request every 20 to 60 seconds
  assert.deepEqual(r.calls.map(([b]) => b), ["a", "b", "c", "a", "b", "c", "a"].slice(0, r.calls.length));
  assert.ok(r.calls.filter(([, m]) => m < 9).length <= 5, `${r.calls.length} asks`);
});

test("Workday lane: shut out all night, it stops in time and says which boards it never asked", async () => {
  const boards = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o"];
  const r = await lane(boards, 45, () => shut);
  assert.ok(r.end <= 45, `ended at ${r.end}`);
  assert.ok(r.calls.length <= 12, `${r.calls.length} asks`);
  assert.deepEqual([...r.left.nothing, ...r.left.unread].sort(), boards);
  assert.equal(r.left.nothing.length, r.calls.length);
});

test("Workday lane: a longer Retry-After wins, half a board is asked again, a broken board gets two tries", async () => {
  const wait = await lane(["a"], 45, (_, __, time) => (time === 1 ? { ...shut, retryAfter: 600 } : whole));
  assert.ok(wait.calls[1][1] >= 10, `asked again at ${wait.calls[1][1]}`);
  const half = await lane(["a", "b"], 45, (b, _, time) => (b === "a" && time < 3 ? { got: "part", limited: true } : whole));
  assert.deepEqual(half.calls.map(([b]) => b), ["a", "b", "a", "a"]);
  assert.deepEqual(half.left, { part: [], nothing: [], unread: [] });
  const still = await lane(["a"], 5, () => ({ got: "part", limited: true }));
  assert.deepEqual(still.left, { part: ["a"], nothing: [], unread: [] });
  const broken = await lane(["a", "b"], 45, (b) => (b === "a" ? { got: "nothing", limited: false } : whole));
  assert.deepEqual(broken.calls.map(([b]) => b), ["a", "b", "a"]);
  assert.deepEqual(broken.left.nothing, ["a"]);
  assert.ok(broken.end < 3, `a broken board held up the lane until ${broken.end}`);
});

test("half a Workday board: marked as part, and asked again it goes on where it stopped", async () => {
  const asked: string[] = [];
  let open = false;
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d)).on("end", () => {
      const q = JSON.parse(body) as { searchText: string; offset: number; limit: number };
      const page = `${q.searchText}@${q.offset}`;
      asked.push(page);
      if (page === "intern@20" && !open) return res.writeHead(429).end();
      const n = q.searchText === "intern" ? 25 : 0;
      const jobPostings = Array.from({ length: Math.max(0, Math.min(q.limit, n - q.offset)) }, (_, i) => ({ title: `Intern ${q.offset + i}`, externalPath: `/job/Zurich/x_${q.offset + i}`, locationsText: "Zurich" }));
      res.end(JSON.stringify({ total: n, jobPostings }));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  try {
    const board = { ats: "workday", origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, tenant: "t", site: "s" } as Parameters<typeof readBoard>[0];
    const first = await readBoard(board);
    assert.equal(first?.length, 20);
    assert.ok(isPart(first!));
    open = true;
    asked.length = 0;
    const second = await readBoard(board);
    assert.equal(second?.length, 25);
    assert.ok(!isPart(second!));
    assert.deepEqual(asked, ["intern@20", "graduate@0", "student@0", "trainee@0"]);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
