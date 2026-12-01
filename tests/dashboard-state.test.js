import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import {
  countPending,
  countUrgent,
  createAccount,
  createPasswordSalt,
  derivePasswordHash,
  findAccountByEmail,
  formatTime,
  formatWeekRange,
  initialState,
  normalizeRoute,
  readAppState,
  routeAccessRedirect,
  toggleTask,
  upsertOrder,
} from "../src/app-state.js";
import {
  renderAuthPage,
  renderLanding,
  renderLifeDashboard,
  renderLifeGoals,
  renderModeLogin,
  renderModePicker,
  renderStudentDashboard,
  renderWorkspaceShell,
} from "../src/views.js";

test("formatTime returns a zero-padded timer value", () => {
  assert.equal(formatTime(25 * 60), "25:00");
  assert.equal(formatTime(9), "00:09");
  assert.equal(formatTime(60), "01:00");
});

test("toggleTask updates completion without changing task details", () => {
  const task = { title: "Finish prototype", completed: false };
  assert.deepEqual(toggleTask(task, true), { title: "Finish prototype", completed: true });
  assert.deepEqual(task, { title: "Finish prototype", completed: false });
});

test("countPending counts only unfinished tasks", () => {
  assert.equal(countPending([
    { title: "Design", completed: true },
    { title: "Review", completed: false },
    { title: "Submit", completed: false },
  ]), 2);
});

test("countUrgent excludes completed urgent tasks", () => {
  assert.equal(countUrgent([
    { title: "Design", urgent: true, completed: true },
    { title: "Review", urgent: true, completed: false },
    { title: "Submit", urgent: false, completed: false },
  ]), 1);
});

test("formatWeekRange handles weeks that cross a month boundary", () => {
  assert.equal(formatWeekRange(new Date(2024, 9, 21), 8), "Oct 21 – 27 · Week 8");
  assert.equal(formatWeekRange(new Date(2024, 9, 28), 9), "Oct 28 – Nov 3 · Week 9");
});

test("normalizeRoute supports a fresh app and hash routes", () => {
  assert.equal(normalizeRoute(""), "/");
  assert.equal(normalizeRoute("#/business/register/3"), "/business/register/3");
  assert.equal(normalizeRoute("#/life/dashboard/"), "/life/dashboard");
});

test("route access requires a general account and a mode-specific sign in", () => {
  assert.equal(routeAccessRedirect("/mode", {}), "/login");
  assert.equal(routeAccessRedirect("/login", {}), "");
  for (const mode of ["business", "student", "life"]) {
    const account = { activeEmail: "member@example.com" };
    assert.equal(routeAccessRedirect(`/${mode}/login`, {}), "/login");
    assert.equal(routeAccessRedirect(`/${mode}/login`, account), "");
    assert.equal(routeAccessRedirect(`/${mode}/dashboard`, account), "/mode");
    assert.equal(routeAccessRedirect(`/${mode}/dashboard`, { ...account, activeMode: mode }), "");
  }
});

test("upsertOrder creates new work orders and updates an existing order", () => {
  const first = { id: "PO-1", name: "Old name", status: "Pending" };
  const created = upsertOrder([], first);
  assert.deepEqual(created, [first]);
  assert.deepEqual(upsertOrder(created, { id: "PO-1", name: "New name" }), [
    { id: "PO-1", name: "New name", status: "Pending" },
  ]);
});

test("readAppState surfaces corrupt saved data instead of silently resetting", () => {
  assert.throws(
    () => readAppState({ getItem: () => "not-json" }),
    /Could not load saved OTrack data/,
  );
});

test("renderLifeGoals shows saved personal goals as escaped content", () => {
  const markup = renderLifeGoals({ lifeGoals: ["Take a break", "<script>alert(1)</script>"] });

  assert.match(markup, /<h2>Take a break<\/h2>/);
  assert.match(markup, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(markup, /<h2><script>/);
});

test("renderLifeGoals provides an inline form for adding a goal", () => {
  const markup = renderLifeGoals({ lifeGoals: [] }, true);

  assert.match(markup, /<form class="life-goal-form" data-form="life-goal">/);
  assert.match(markup, /id="life-goal-title"[^>]*required/);
  assert.match(markup, /data-action="cancel-life-goal"/);
});

test("renderLifeDashboard provides an inline form for editing a note", () => {
  const markup = renderLifeDashboard({
    ...initialState,
    lifeProfile: { ...initialState.lifeProfile, intention: "Be kind to yourself" },
  }, true);

  assert.match(markup, /<form class="intention-edit-form" data-form="life-intention">/);
  assert.match(markup, /value="Be kind to yourself"/);
  assert.match(markup, /data-action="cancel-intention"/);
});

test("renderWorkspaceShell creates a single content wrapper", () => {
  const previousLocation = globalThis.location;
  globalThis.location = { hash: "#/business/dashboard" };

  try {
    const markup = renderWorkspaceShell("business", { name: "R", company: "Example" }, "<p>Dashboard</p>");

    assert.equal((markup.match(/class="workspace-content"/g) || []).length, 1);
    assert.match(markup, /<p>Dashboard<\/p>/);
  } finally {
    if (previousLocation === undefined) {
      delete globalThis.location;
    } else {
      globalThis.location = previousLocation;
    }
  }
});

test("general accounts normalize email and reject duplicate addresses", () => {
  const account = { email: "Student@Example.com", name: "Student" };
  const accounts = createAccount([], account);

  assert.equal(accounts[0].email, "student@example.com");
  assert.equal(findAccountByEmail(accounts, "STUDENT@example.com"), accounts[0]);
  assert.throws(() => createAccount(accounts, { email: "student@example.com" }), /already exists/);
});

test("account passwords are stored as salted, verifiable hashes", async () => {
  const salt = createPasswordSalt(webcrypto);
  const hash = await derivePasswordHash("correct horse battery", salt, webcrypto);

  assert.notEqual(hash, "correct horse battery");
  assert.equal(await derivePasswordHash("correct horse battery", salt, webcrypto), hash);
  assert.notEqual(await derivePasswordHash("different password", salt, webcrypto), hash);
  assert.notEqual(createPasswordSalt(webcrypto), salt);
});

test("login and signup views expose their account forms", () => {
  assert.match(renderAuthPage("login"), /data-form="login"/);
  assert.match(renderAuthPage("login"), /GENERAL ACCOUNT SIGN IN/);
  assert.match(renderAuthPage("signup"), /data-form="signup"/);
  assert.match(renderAuthPage("signup"), /YOUR GENERAL ACCOUNT/);
  assert.match(renderAuthPage("signup"), /name="confirmPassword"/);
  assert.match(renderAuthPage("login", "Invalid sign in").replaceAll("&amp;", "&"), /role="alert">Invalid sign in/);
});

test("landing page follows the Figma general-account sign-in design", () => {
  const markup = renderLanding();

  assert.match(markup, /One Operating System/);
  assert.match(markup, /Perfect Harmony/);
  assert.match(markup, /ACCESS IT NOW!/);
  assert.match(markup, /data-form="login"/);
  assert.match(markup, /Continue with Google Workspace/);
  assert.match(markup, /Continue with Apple ID/);
  assert.match(markup, /<img class="brand-mark" src="\/assets\/otrack-logo\.png" alt="" \/>/);
});

test("site metadata and Vercel config serve the OTrack logo as the favicon", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));

  assert.match(html, /rel="icon" type="image\/png" href="\/assets\/otrack-logo\.png"/);
  assert.match(html, /rel="apple-touch-icon" href="\/assets\/otrack-logo\.png"/);
  assert.equal(vercel.outputDirectory, ".");
});

test("mode picker requires an additional sign in for each workspace", () => {
  const markup = renderModePicker();

  assert.match(markup, /GENERAL ACCOUNT VERIFIED/);
  assert.match(markup, /href="#\/business\/login" data-route="\/business\/login"/);
  assert.match(markup, /href="#\/student\/login" data-route="\/student\/login"/);
  assert.match(markup, /href="#\/life\/login" data-route="\/life\/login"/);
  for (const mode of ["business", "student", "life"]) {
    assert.match(renderModeLogin(mode), new RegExp(`data-form="mode-login" data-mode="${mode}"`));
  }
  assert.match(renderModeLogin("student"), /Use the same credentials as your general OTrack account/);
  assert.match(renderModeLogin("student", "Invalid password", "student@example.com"), /value="student@example\.com"/);
  assert.match(renderModeLogin("student", "Invalid password", "student@example.com"), /role="alert">Invalid password/);
});

test("student dashboard uses the saved student and study data", () => {
  const markup = renderStudentDashboard(initialState);

  assert.match(markup, /Good morning, Fariz/);
  assert.match(markup, /BINUS University/);
  assert.match(markup, /Complete Figma Microinteraction/);
  assert.match(markup, /id="timer-toggle"/);
});
