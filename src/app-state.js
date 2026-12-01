export const initialState = {
  profile: {
    name: "Fariz Rayhan",
    email: "fariz.rayhan@example.com",
    company: "Bubblegum Company",
    organization: "BINUS University",
  },
  accounts: [],
  activeEmail: "",
  activeMode: "",
  registration: {},
  studentProfile: {
    university: "BINUS University",
    school: "School of Computer Science",
    major: "Software Engineering Major",
    semester: "5",
  },
  studentSchedule: [
    { id: "class-1", day: "MON", date: 24, time: "09:00", duration: "90 min", course: "CS-301 Human Computer Interaction", instructor: "Dr. Rina Putri", location: "Room 501", kind: "LECTURE", color: "blue" },
    { id: "class-2", day: "MON", date: 24, time: "13:30", duration: "60 min", course: "CS-302 Database Systems", instructor: "Prof. Aditya", location: "Lab 4", kind: "PRACTICUM", color: "violet" },
    { id: "class-3", day: "TUE", date: 25, time: "10:00", duration: "90 min", course: "CS-305 Software Engineering", instructor: "Dr. Nabila", location: "Room 302", kind: "LECTURE", color: "mint" },
  ],
  studentTasks: [
    { id: "study-1", title: "Complete Figma Microinteraction", course: "CS-301 HCI", due: "Due tomorrow", priority: "High", completed: false },
    { id: "study-2", title: "Database normalization worksheet", course: "CS-302 Database Systems", due: "Due Nov 27", priority: "Medium", completed: false },
  ],
  studentMaterials: [
    { id: "material-1", title: "Human Interface Guidelines", course: "CS-301 HCI", type: "PDF", updated: "Added today" },
    { id: "material-2", title: "Database Systems — Week 8", course: "CS-302 Database Systems", type: "SLIDES", updated: "Added yesterday" },
  ],
  lifeProfile: {},
  orders: [
    {
      id: "PO-2026-075",
      name: "E-Commerce Checkout Revamp",
      client: "Kopi Kenangan Group",
      category: "Web Development",
      deadline: "2026-10-30",
      status: "In Progress",
      operator: "Siti Aminah",
      priority: "High",
      progress: 68,
    },
    {
      id: "PO-2026-082",
      name: "Fintech Mobile App UI",
      client: "PT Keren Digital",
      category: "Mobile Development",
      deadline: "2026-10-28",
      status: "Overdue",
      operator: "Farhan Rizky",
      priority: "Urgent",
      progress: 42,
    },
    {
      id: "PO-2026-089",
      name: "Brand Identity Redesign",
      client: "Toko Sejahtera",
      category: "Design & Branding",
      deadline: "2026-10-28",
      status: "In Progress",
      operator: "Budi Santoso",
      priority: "Medium",
      progress: 35,
    },
    {
      id: "PO-2026-061",
      name: "Annual Financial Report Layout",
      client: "Bank Mega Makmur",
      category: "Print & Publishing",
      deadline: "2026-10-18",
      status: "Completed",
      operator: "Dian Pratama",
      priority: "Low",
      progress: 100,
    },
  ],
  lifeTasks: [
    { id: "life-1", title: "Morning walk", category: "Health", time: "07:00", completed: true },
    { id: "life-2", title: "Prepare portfolio update", category: "Personal growth", time: "10:30", completed: false },
    { id: "life-3", title: "Pick up groceries", category: "Home", time: "17:00", completed: false },
  ],
  lifeGoals: [],
};

export function normalizeRoute(hash) {
  const route = (hash || "").replace(/^#/, "").replace(/\/+$/, "");
  return route || "/";
}

export function routeAccessRedirect(route, state) {
  const mode = route.match(/^\/(business|student|life)(?:\/|$)/)?.[1];
  if ((route === "/mode" || mode) && !state.activeEmail) return "/login";
  if (mode && route !== `/${mode}/login` && state.activeMode !== mode) return "/mode";
  return "";
}

export function readAppState(storage) {
  const saved = storage.getItem("otrack-app-state");
  if (!saved) return structuredClone(initialState);
  try {
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.orders) || !Array.isArray(parsed.lifeTasks)) {
      throw new Error("Saved OTrack data has an invalid shape.");
    }
    return { ...structuredClone(initialState), ...parsed };
  } catch (error) {
    throw new Error(`Could not load saved OTrack data: ${error.message}`);
  }
}

export function saveAppState(storage, state) {
  storage.setItem("otrack-app-state", JSON.stringify(state));
}

export function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

export function findAccountByEmail(accounts, email) {
  const normalizedEmail = normalizeEmail(email);
  return accounts.find((account) => normalizeEmail(account.email) === normalizedEmail);
}

export function createAccount(accounts, account) {
  const email = normalizeEmail(account.email);
  if (findAccountByEmail(accounts, email)) {
    throw new Error("An account with this email already exists.");
  }
  return [{ ...account, email }, ...accounts];
}

export function createPasswordSalt(cryptoProvider = globalThis.crypto) {
  if (!cryptoProvider?.getRandomValues) throw new Error("Secure password hashing is unavailable in this browser.");
  return Array.from(cryptoProvider.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function derivePasswordHash(password, salt, cryptoProvider = globalThis.crypto) {
  if (!cryptoProvider?.subtle) throw new Error("Secure password hashing is unavailable in this browser.");
  const saltBytes = new Uint8Array(salt.match(/.{2}/g).map((byte) => Number.parseInt(byte, 16)));
  const key = await cryptoProvider.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await cryptoProvider.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes, iterations: 120_000, hash: "SHA-256" },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function upsertOrder(orders, order) {
  const index = orders.findIndex((item) => item.id === order.id);
  if (index === -1) return [order, ...orders];
  return orders.map((item, itemIndex) => itemIndex === index ? { ...item, ...order } : item);
}

export function formatDate(dateString) {
  if (!dateString) return "Not set";
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "Not set";
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function toggleTask(task, completed) {
  return { ...task, completed };
}

export function countPending(tasks) {
  return tasks.filter((task) => !task.completed).length;
}

export function countUrgent(tasks) {
  return tasks.filter((task) => task.urgent && !task.completed).length;
}

export function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

export function formatWeekRange(startDate, weekNumber) {
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + 6);
  const formatDatePart = (date) => `${date.toLocaleString("en", { month: "short" })} ${date.getDate()}`;
  const startMonth = startDate.toLocaleString("en", { month: "short" });
  const endMonth = endDate.toLocaleString("en", { month: "short" });
  const range = startMonth === endMonth
    ? `${startMonth} ${startDate.getDate()} – ${endDate.getDate()}`
    : `${formatDatePart(startDate)} – ${formatDatePart(endDate)}`;
  return `${range} · Week ${weekNumber}`;
}

export const registrationSteps = [
  {
    title: "Organization Identity",
    description: "Tell us the legal name and purpose of your organization.",
    fields: [
      ["legalName", "Legal company entity name", "text", "Bubblegum Company"],
      ["mission", "Executive summary & operational mission", "textarea", "What does your organization do?"],
      ["established", "Year established", "number", "2018"],
      ["businessType", "Business entity type", "select", "Choose an entity type", ["Private company", "Public company", "Non-profit", "Sole proprietorship"]],
    ],
  },
  {
    title: "Operational Location",
    description: "Set your main office, service regions, and official channels.",
    fields: [
      ["address", "Registered business address", "text", "Street, city, and postal code"],
      ["country", "Country / region", "select", "Choose a country", ["Indonesia", "Singapore", "Malaysia", "Other"]],
      ["telephone", "Official telephone", "tel", "+62 21 555 0100"],
      ["website", "Company website", "url", "https://example.com"],
    ],
  },
  {
    title: "Ownership & Scale",
    description: "Help us understand the size and ownership of your organization.",
    fields: [
      ["employeeCount", "Number of employees", "select", "Choose a range", ["1–10", "11–50", "51–200", "201–500", "500+"]],
      ["annualRevenue", "Annual revenue range", "select", "Choose a range", ["Under $100K", "$100K–$1M", "$1M–$10M", "$10M+"]],
      ["ownership", "Ownership structure", "select", "Choose an ownership type", ["Privately held", "Publicly traded", "Partnership", "Other"]],
      ["taxId", "Business / tax identification number", "text", "Enter your registered ID"],
    ],
  },
  {
    title: "Operations & Security",
    description: "Choose how your team works and protects project information.",
    fields: [
      ["industry", "Primary industry", "select", "Choose an industry", ["Technology", "Professional services", "Retail & commerce", "Finance", "Education", "Other"]],
      ["timezone", "Operating time zone", "select", "Choose your time zone", ["Asia/Jakarta (UTC+7)", "Asia/Singapore (UTC+8)", "Asia/Kuala_Lumpur (UTC+8)", "UTC"]],
      ["securityContact", "Security contact email", "email", "security@example.com"],
      ["dataPolicy", "Data handling policy", "select", "Choose a policy", ["Standard internal access", "Confidential by project", "Restricted / regulated"]],
    ],
  },
  {
    title: "Documents & Review",
    description: "Review your organization details and complete setup.",
    fields: [
      ["registrationNumber", "Company registration number", "text", "Enter your registration number"],
      ["authorizedName", "Authorized representative", "text", "Full legal name"],
      ["authorizedEmail", "Representative email", "email", "name@company.com"],
      ["termsAccepted", "I confirm that I am authorized to register this organization.", "checkbox", ""],
    ],
  },
];
