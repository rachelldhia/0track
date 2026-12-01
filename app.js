import {
  countPending,
  createAccount,
  createPasswordSalt,
  derivePasswordHash,
  findAccountByEmail,
  formatDate,
  formatTime,
  initialState,
  normalizeRoute,
  readAppState,
  registrationSteps,
  routeAccessRedirect,
  saveAppState,
  toggleTask,
  upsertOrder,
} from "./src/app-state.js";
import {
  escapeHtml,
  renderBusinessDashboard,
  renderBusinessHistory,
  renderAuthPage,
  renderLanding,
  renderLifeDashboard,
  renderLifeGoals,
  renderLifeProfile,
  renderLifeSchedule,
  renderModeLogin,
  renderModePicker,
  renderOrderDetails,
  renderOrderForm,
  renderRegistration,
  renderStudentDashboard,
  renderStudentMaterials,
  renderStudentSchedule,
  renderWorkspaceShell,
} from "./src/views.js";

const app = document.querySelector("#app");
const toast = document.querySelector("#toast");
let state;
let toastTimeout;
let timerInterval;
let remainingSeconds = 25 * 60;
let addingLifeGoal = false;
let editingIntention = false;
let authError = "";
let authEmail = "";

try {
  state = readAppState(window.localStorage);
} catch (error) {
  app.innerHTML = `<main class="state-error"><span>!</span><p class="public-kicker">OTrack couldn't load</p><h1>Your saved workspace needs attention.</h1><p>${escapeHtml(error.message)}</p><button class="button button-light" type="button" data-action="clear-saved-state">Clear saved workspace data</button></main>`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("is-visible"), 2800);
}

function persist() {
  try {
    saveAppState(window.localStorage, state);
  } catch (error) {
    showToast(`Your change is visible, but could not be saved: ${error.message}`);
  }
}

function navigate(route) {
  window.location.hash = route === "/" ? "#/" : `#${route}`;
}

function findOrder(orderId) {
  return state.orders.find((order) => order.id === orderId);
}

function render() {
  if (!state) return;
  const route = normalizeRoute(window.location.hash);
  document.title = route === "/" ? "OTrack — OmniTracker" : `OTrack — ${route.split("/").filter(Boolean).slice(-1)[0].replaceAll("-", " ") || "OmniTracker"}`;
  const redirect = routeAccessRedirect(route, state);
  if (redirect) {
    navigate(redirect);
    return;
  }

  if (route === "/") {
    app.innerHTML = renderLanding(authError, authEmail);
  } else if (route === "/mode") {
    app.innerHTML = renderModePicker();
  } else if (route === "/login" || route === "/signup") {
    app.innerHTML = renderAuthPage(route.slice(1), authError, authEmail);
  } else if (/^\/(business|student|life)\/login$/.test(route)) {
    const mode = route.split("/")[1];
    app.innerHTML = renderModeLogin(mode, authError, authEmail || state.activeEmail);
  } else if (route.startsWith("/business/register/")) {
    const stepNumber = Number(route.split("/").at(-1)) || 1;
    app.innerHTML = renderRegistration(stepNumber, state);
  } else if (route === "/business/dashboard" || route === "/business/orders") {
    const content = route === "/business/dashboard"
      ? renderBusinessDashboard(state)
      : renderOrdersList();
    app.innerHTML = renderWorkspaceShell("business", state.profile, content);
  } else if (route === "/business/orders/new") {
    app.innerHTML = renderWorkspaceShell("business", state.profile, renderOrderForm(state.orderDraft || {}));
  } else if (route.startsWith("/business/orders/") && route.endsWith("/edit")) {
    const orderId = decodeURIComponent(route.split("/").at(-2));
    app.innerHTML = renderWorkspaceShell("business", state.profile, renderOrderForm(findOrder(orderId) || {}));
  } else if (route.startsWith("/business/orders/")) {
    const orderId = decodeURIComponent(route.split("/").at(-1));
    app.innerHTML = renderWorkspaceShell("business", state.profile, renderOrderDetails(findOrder(orderId)));
  } else if (route === "/business/history") {
    app.innerHTML = renderWorkspaceShell("business", state.profile, renderBusinessHistory(state));
  } else if (route === "/life/profile") {
    app.innerHTML = renderLifeProfile(state.lifeProfile);
  } else if (route === "/life/dashboard") {
    app.innerHTML = renderWorkspaceShell("life", state.profile, renderLifeDashboard(state, editingIntention));
  } else if (route === "/life/schedule") {
    app.innerHTML = renderWorkspaceShell("life", state.profile, renderLifeSchedule(state));
  } else if (route === "/life/goals") {
    app.innerHTML = renderWorkspaceShell("life", state.profile, renderLifeGoals(state, addingLifeGoal));
  } else if (route === "/student/dashboard") {
    app.innerHTML = renderWorkspaceShell("student", { ...state.profile, organization: state.studentProfile.university }, renderStudentDashboard(state));
  } else if (route === "/student/schedule") {
    app.innerHTML = renderWorkspaceShell("student", { ...state.profile, organization: state.studentProfile.university }, renderStudentSchedule(state));
  } else if (route === "/student/materials") {
    app.innerHTML = renderWorkspaceShell("student", { ...state.profile, organization: state.studentProfile.university }, renderStudentMaterials(state));
  } else {
    app.innerHTML = `<main class="state-error"><span>?</span><p class="public-kicker">PAGE NOT FOUND</p><h1>This page isn't in your workspace.</h1><a class="button button-primary" href="#/" data-route="/">Go to OTrack home</a></main>`;
  }
  bindRenderedPage();
}

function renderOrdersList() {
  const rows = state.orders.map((order) => `<tr><td><a class="order-id" href="#/business/orders/${encodeURIComponent(order.id)}" data-route="/business/orders/${encodeURIComponent(order.id)}">${escapeHtml(order.id)}</a><strong>${escapeHtml(order.name)}</strong></td><td>${escapeHtml(order.client)}</td><td>${escapeHtml(order.category)}</td><td>${formatDate(order.deadline)}</td><td><span class="status-pill status-${order.status.toLowerCase().replaceAll(" ", "-")}">${escapeHtml(order.status)}</span></td><td><a class="table-link" href="#/business/orders/${encodeURIComponent(order.id)}/edit" data-route="/business/orders/${encodeURIComponent(order.id)}/edit">Edit</a></td></tr>`).join("");
  return `<div class="business-page-heading"><div><p class="eyebrow">BUSINESS MODE / WORKSPACE</p><h1>Projects & Work Orders</h1><p>Keep client commitments, deadlines, and delivery status together.</p></div><a class="button button-primary" href="#/business/orders/new" data-route="/business/orders/new">＋ Create project</a></div><section class="business-panel history-panel"><div class="history-toolbar"><label class="table-search">⌕ <input id="orders-list-search" placeholder="Search projects or clients..." /></label><select id="orders-list-status" aria-label="Filter by status"><option value="">All statuses</option><option>In Progress</option><option>Overdue</option><option>Pending</option><option>Completed</option></select><button class="button button-light button-compact" type="button" data-action="export-orders">↓ Export CSV</button></div><div class="table-scroll"><table class="data-table orders-list-table"><thead><tr><th>ORDER / PROJECT</th><th>CLIENT</th><th>CATEGORY</th><th>DEADLINE</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody id="orders-list-body">${rows || '<tr><td colspan="6" class="empty-state">No projects yet. Create your first work order.</td></tr>'}</tbody></table></div><div class="history-end"><span>${state.orders.length} orders in your workspace</span></div></section>`;
}

function updateOrderListFilters() {
  const search = (document.querySelector("#orders-list-search")?.value || "").trim().toLowerCase();
  const status = document.querySelector("#orders-list-status")?.value || "";
  const rows = document.querySelectorAll("#orders-list-body tr");
  rows.forEach((row) => {
    const matchesText = row.textContent.toLowerCase().includes(search);
    const matchesStatus = !status || row.querySelector(".status-pill")?.textContent === status;
    row.hidden = !(matchesText && matchesStatus);
  });
}

function updateDashboardFilters() {
  const search = (document.querySelector("#order-search")?.value || "").trim().toLowerCase();
  const status = document.querySelector("#order-status-filter")?.value || "";
  const category = document.querySelector("#order-category-filter")?.value || "";
  const rows = document.querySelectorAll("#orders-table-body tr");
  rows.forEach((row) => {
    const matchesText = row.textContent.toLowerCase().includes(search);
    const matchesStatus = !status || row.querySelector(".status-pill")?.textContent === status;
    const matchesCategory = !category || row.cells[2]?.textContent === category;
    row.hidden = !(matchesText && matchesStatus && matchesCategory);
  });
}

function exportCsv() {
  const rows = [
    ["PO Number", "Project", "Client", "Category", "Deadline", "Status", "Assigned operator"],
    ...state.orders.map((order) => [order.id, order.name, order.client, order.category, order.deadline, order.status, order.operator]),
  ];
  const csv = rows.map((row) => row.map((value) => `"${String(value || "").replaceAll('"', '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = "otrack-work-orders.csv";
  link.click();
  URL.revokeObjectURL(downloadUrl);
  showToast("Work order CSV exported");
}

function bindRenderedPage() {
  const signupForm = document.querySelector('[data-form="signup"]');
  if (signupForm) {
    signupForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(signupForm).entries());
      if (values.password !== values.confirmPassword) {
        authError = "Those passwords do not match. Please try again.";
        render();
        return;
      }
      try {
        const salt = createPasswordSalt();
        const passwordHash = await derivePasswordHash(values.password, salt);
        const account = {
          name: values.name.trim(),
          email: values.email.trim(),
          salt,
          passwordHash,
          profile: { name: values.name.trim(), email: values.email.trim(), organization: state.profile.organization },
        };
        state.accounts = createAccount(state.accounts || [], account);
        state.profile = { ...state.profile, ...account.profile };
        state.activeEmail = account.email;
        state.activeMode = "";
        state.studentProfile = { ...state.studentProfile, name: account.name };
        authError = "";
        authEmail = "";
        persist();
        navigate("/mode");
      } catch (error) {
        authError = error.message;
        render();
      }
    });
  }

  const loginForm = document.querySelector('[data-form="login"]');
  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(loginForm).entries());
      authEmail = values.email.trim();
      const account = findAccountByEmail(state.accounts || [], values.email);
      if (!account) {
        authError = "We couldn't find an account with that email. Create an account to get started.";
        render();
        return;
      }
      try {
        const passwordHash = await derivePasswordHash(values.password, account.salt);
        if (passwordHash !== account.passwordHash) {
          authError = "That email and password combination doesn't match.";
          render();
          return;
        }
        state.profile = { ...state.profile, ...account.profile };
        state.activeEmail = account.email;
        state.activeMode = "";
        authError = "";
        authEmail = "";
        persist();
        navigate("/mode");
      } catch (error) {
        authError = error.message;
        render();
      }
    });
  }

  const modeLoginForm = document.querySelector('[data-form="mode-login"]');
  if (modeLoginForm) {
    modeLoginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(modeLoginForm).entries());
      authEmail = values.email.trim();
      const account = findAccountByEmail(state.accounts || [], values.email);
      if (!account || account.email !== state.activeEmail) {
        authError = "Use the same email address as your active general account.";
        render();
        return;
      }
      try {
        const passwordHash = await derivePasswordHash(values.password, account.salt);
        if (passwordHash !== account.passwordHash) {
          authError = "That email and password combination doesn't match.";
          render();
          return;
        }
        state.profile = { ...state.profile, ...account.profile };
        state.activeMode = modeLoginForm.dataset.mode;
        authError = "";
        authEmail = "";
        persist();
        const destination = state.activeMode === "business"
          ? "/business/register/1"
          : state.activeMode === "student"
            ? "/student/dashboard"
            : "/life/profile";
        navigate(destination);
      } catch (error) {
        authError = error.message;
        render();
      }
    });
  }

  const registrationForm = document.querySelector('[data-form="registration"]');
  if (registrationForm) {
    registrationForm.addEventListener("input", updateRegistrationDraft);
    registrationForm.addEventListener("change", updateRegistrationDraft);
    registrationForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const currentStep = Number(registrationForm.dataset.step);
      updateRegistrationDraft();
      if (currentStep < registrationSteps.length) {
        persist();
        navigate(`/business/register/${currentStep + 1}`);
        return;
      }
      state.profile.company = state.registration.legalName;
      persist();
      showToast("Business workspace created. Welcome to OTrack!");
      navigate("/business/dashboard");
    });
  }

  const lifeProfileForm = document.querySelector('[data-form="life-profile"]');
  if (lifeProfileForm) {
    lifeProfileForm.addEventListener("submit", (event) => {
      event.preventDefault();
      state.lifeProfile = Object.fromEntries(new FormData(lifeProfileForm).entries());
      persist();
      navigate("/life/dashboard");
    });
  }

  const lifeGoalForm = document.querySelector('[data-form="life-goal"]');
  if (lifeGoalForm) {
    lifeGoalForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const title = new FormData(lifeGoalForm).get("title")?.toString().trim() || "";
      if (!title) return;
      state.lifeGoals = [...(state.lifeGoals || []), title];
      addingLifeGoal = false;
      persist();
      render();
      showToast(`Goal added: ${title}`);
    });
  }

  const intentionForm = document.querySelector('[data-form="life-intention"]');
  if (intentionForm) {
    intentionForm.addEventListener("submit", (event) => {
      event.preventDefault();
      state.lifeProfile.intention = new FormData(intentionForm).get("intention")?.toString().trim() || "";
      editingIntention = false;
      persist();
      render();
      showToast("Your note has been updated.");
    });
  }

  const orderForm = document.querySelector('[data-form="order"]');
  if (orderForm) {
    orderForm.addEventListener("input", updateOrderDraft);
    orderForm.addEventListener("change", updateOrderDraft);
    orderForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const formData = new FormData(orderForm);
      const values = Object.fromEntries(formData.entries());
      const attachments = formData.getAll("attachments")
        .filter((file) => file instanceof File && file.name)
        .map((file) => file.name);
      delete values.attachments;
      const existingId = orderForm.dataset.orderId;
      const order = {
        ...state.orderDraft,
        ...values,
        id: existingId || values.id || `PO-${new Date().getFullYear()}-${String(Date.now()).slice(-3)}`,
        status: values.status || "Pending",
        progress: existingId ? findOrder(existingId)?.progress || 0 : 0,
        attachments: attachments.length ? attachments : state.orderDraft?.attachments || [],
      };
      state.orders = upsertOrder(state.orders, order);
      delete state.orderDraft;
      persist();
      showToast(existingId ? "Project changes saved" : "Work order created");
      navigate(`/business/orders/${encodeURIComponent(order.id)}`);
    });
  }

  document.querySelectorAll("[data-route]").forEach((element) => {
    element.addEventListener("click", (event) => {
      if (element.tagName === "A") {
        event.preventDefault();
      }
      navigate(element.dataset.route);
    });
  });

  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => handleAction(button.dataset.action));
  });

  document.querySelectorAll("[data-toast]").forEach((button) => {
    button.addEventListener("click", () => showToast(button.dataset.toast));
  });

  document.querySelectorAll("[data-life-task]").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      const index = state.lifeTasks.findIndex((task) => task.id === checkbox.dataset.lifeTask);
      if (index < 0) return;
      state.lifeTasks[index] = toggleTask(state.lifeTasks[index], checkbox.checked);
      persist();
      render();
      showToast(checkbox.checked ? "One small thing done. Nice work." : "Plan moved back to your list.");
    });
  });

  document.querySelectorAll("[data-student-task]").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      const task = state.studentTasks.find((item) => item.id === checkbox.dataset.studentTask);
      if (!task) return;
      task.completed = checkbox.checked;
      persist();
      render();
      showToast(checkbox.checked ? "Study task completed. Nice work." : "Study task moved back to your list.");
    });
  });

  document.querySelector('[data-form="student-schedule"]')?.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    state.studentSchedule.push({
      id: `class-${Date.now()}`,
      ...values,
      instructor: values.location,
      kind: "CLASS",
      color: "blue",
    });
    persist();
    render();
    showToast("Class added to your study schedule.");
  });

  document.querySelector('[data-form="student-task"]')?.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    state.studentTasks.push({ id: `study-${Date.now()}`, ...values, priority: "Medium", completed: false });
    persist();
    render();
    showToast("Study task added.");
  });

  document.querySelector('[data-form="student-material"]')?.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    state.studentMaterials.unshift({ id: `material-${Date.now()}`, ...values, updated: "Added just now" });
    persist();
    render();
    showToast("Study material saved to your library.");
  });

  document.querySelectorAll("[data-student-week]").forEach((button) => {
    button.addEventListener("click", () => {
      const label = document.querySelector("#student-week-label");
      const week = Number(label.dataset.week || "48") + Number(button.dataset.studentWeek);
      label.dataset.week = String(week);
      label.textContent = `Week ${week}`;
    });
  });

  document.querySelectorAll("[data-student-day]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-student-day]").forEach((day) => day.classList.remove("is-today"));
      button.classList.add("is-today");
      document.querySelectorAll(".schedule-item[data-day]").forEach((item) => {
        item.hidden = item.dataset.day !== button.dataset.studentDay;
      });
    });
  });

  document.querySelector("#orders-list-search")?.addEventListener("input", updateOrderListFilters);
  document.querySelector("#orders-list-status")?.addEventListener("change", updateOrderListFilters);
  document.querySelector("#order-search")?.addEventListener("input", updateDashboardFilters);
  document.querySelector("#order-status-filter")?.addEventListener("change", updateDashboardFilters);
  document.querySelector("#order-category-filter")?.addEventListener("change", updateDashboardFilters);
  document.querySelector("#history-search")?.addEventListener("input", () => {
    const query = document.querySelector("#history-search").value.toLowerCase();
    document.querySelectorAll(".history-table tbody tr").forEach((row) => {
      row.hidden = !row.textContent.toLowerCase().includes(query);
    });
  });

  document.querySelector('[data-form="life-task"]')?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    state.lifeTasks.push({
      id: `life-${Date.now()}`,
      title: values.title.trim(),
      category: values.category,
      time: new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()),
      completed: false,
    });
    persist();
    render();
    showToast("Added to today's plans.");
  });

  document.querySelectorAll("[data-life-week]").forEach((button) => {
    button.addEventListener("click", () => {
      const label = document.querySelector("#life-week-label");
      const week = Number(label.dataset.week || "8") + Number(button.dataset.lifeWeek);
      label.dataset.week = String(week);
      label.textContent = `Week ${week}`;
    });
  });

  const timerToggle = document.querySelector("#timer-toggle");
  const timerReset = document.querySelector("#timer-reset");
  if (timerToggle && timerReset) bindTimer(timerToggle, timerReset);
}

function updateRegistrationDraft() {
  const form = document.querySelector('[data-form="registration"]');
  if (!form) return;
  for (const [name, value] of new FormData(form).entries()) {
    state.registration[name] = value;
  }
  form.querySelectorAll('input[type="checkbox"]').forEach((input) => {
    state.registration[input.name] = input.checked;
  });
}

function updateOrderDraft() {
  const form = document.querySelector('[data-form="order"]');
  if (!form) return;
  const formData = new FormData(form);
  const values = Object.fromEntries(formData.entries());
  const attachments = formData.getAll("attachments")
    .filter((file) => file instanceof File && file.name)
    .map((file) => file.name);
  delete values.attachments;
  state.orderDraft = { ...values, ...(attachments.length ? { attachments } : {}) };
  persist();
}

function handleAction(action) {
  if (action === "clear-saved-state") {
    window.localStorage.removeItem("otrack-app-state");
    window.location.hash = "#/";
    window.location.reload();
  } else if (action === "export-orders") {
    exportCsv();
  } else if (action === "export-history") {
    showToast("Audit trail export is ready.");
  } else if (action === "save-order-draft") {
    updateOrderDraft();
    showToast("Draft saved in this browser.");
  } else if (action === "profile-menu") {
    showToast("Profile settings are coming soon.");
  } else if (action === "logout") {
    state.activeEmail = "";
    state.activeMode = "";
    persist();
    authError = "";
    navigate("/login");
  } else if (action === "add-life-task") {
    if (normalizeRoute(window.location.hash) !== "/life/dashboard") {
      navigate("/life/dashboard");
      window.setTimeout(() => document.querySelector('[name="title"]')?.focus(), 0);
    } else {
      document.querySelector('[name="title"]')?.focus();
    }
  } else if (action === "breathe") {
    const button = document.querySelector('[data-action="breathe"]');
    button.disabled = true;
    button.textContent = "Breathe in… and out";
    showToast("Take one slow breath. You're right where you need to be.");
    window.setTimeout(() => {
      if (button.isConnected) {
        button.disabled = false;
        button.innerHTML = 'Start a mindful minute <span>→</span>';
      }
    }, 5000);
  } else if (action === "edit-intention") {
    editingIntention = true;
    render();
    document.querySelector("#life-intention-input")?.focus();
  } else if (action === "cancel-intention") {
    editingIntention = false;
    render();
  } else if (action === "add-life-goal") {
    addingLifeGoal = true;
    render();
    document.querySelector("#life-goal-title")?.focus();
  } else if (action === "cancel-life-goal") {
    addingLifeGoal = false;
    render();
  }
}

function bindTimer(toggleButton, resetButton) {
  const display = document.querySelector("#timer-display");
  const ring = document.querySelector("#timer-ring");
  toggleButton.addEventListener("click", () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = undefined;
      toggleButton.innerHTML = 'Resume focus <span aria-hidden="true">▶</span>';
      ring.classList.remove("is-running");
      return;
    }
    toggleButton.innerHTML = 'Pause focus <span aria-hidden="true">Ⅱ</span>';
    ring.classList.add("is-running");
    timerInterval = window.setInterval(() => {
      remainingSeconds = Math.max(0, remainingSeconds - 1);
      display.textContent = formatTime(remainingSeconds);
      if (remainingSeconds === 0) {
        clearInterval(timerInterval);
        timerInterval = undefined;
        toggleButton.innerHTML = 'Start focus <span aria-hidden="true">▶</span>';
        ring.classList.remove("is-running");
        showToast("Focus interval complete — take a short break.");
      }
    }, 1000);
  });
  resetButton.addEventListener("click", () => {
    clearInterval(timerInterval);
    timerInterval = undefined;
    remainingSeconds = 25 * 60;
    display.textContent = formatTime(remainingSeconds);
    toggleButton.innerHTML = 'Start focus <span aria-hidden="true">▶</span>';
    ring.classList.remove("is-running");
    showToast("Focus timer reset.");
  });
}

window.addEventListener("hashchange", render);
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    document.querySelector(".workspace-search input, #dashboard-search")?.focus();
  }
});

render();
