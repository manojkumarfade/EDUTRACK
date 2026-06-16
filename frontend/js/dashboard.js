import { requireAuth, signOut } from "./auth.js";
import { del, get, post, put } from "./api.js";

const state = {
  auth: null,
  students: [],
  usersLoaded: false,
  editingStudentId: null,
  pendingDeleteId: null,
  pendingUserDeleteId: null,
  lastFocused: null,
  searchTimer: null,
};

const icons = {
  edit: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>',
  trash: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
};

function qs(selector) {
  return document.querySelector(selector);
}

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDate(value) {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Never";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getInitials(nameOrEmail = "") {
  const source = nameOrEmail.trim() || "User";
  const pieces = source.includes("@") ? [source[0]] : source.split(/\s+/);
  return pieces.slice(0, 2).map((piece) => piece[0]?.toUpperCase()).join("");
}

function setUserChrome(auth) {
  qs("#sidebar-user-name").textContent = auth.name || auth.email;
  qs("#sidebar-user-role").textContent = auth.role;
  qs("#sidebar-avatar").textContent = getInitials(auth.name || auth.email);
  qs("#mobile-user-name").textContent = auth.name || "EduTrack";
}

function showSection(sectionName) {
  document.querySelectorAll(".section-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.section === sectionName);
  });
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.section === sectionName);
  });
  if (sectionName === "users" && !state.usersLoaded) {
    loadUsers();
  }
  if (sectionName === "students" && !state.students.length) {
    loadStudents();
  }
}

function getStatusInfo(marks) {
  const score = Number(marks);
  if (score >= 75) return { label: "Excellent", className: "badge-excellent" };
  if (score >= 40) return { label: "Pass", className: "badge-pass" };
  return { label: "Needs Improvement", className: "badge-needs-improvement" };
}

function getFilters() {
  return {
    name: qs("#search-input").value.trim(),
    classFilter: qs("#class-filter").value,
  };
}

function buildStudentEndpoint(name = "", classFilter = "") {
  const params = new URLSearchParams();
  if (name) params.set("name", name);
  if (classFilter) params.set("class", classFilter);
  const query = params.toString();
  return query ? `/api/students?${query}` : "/api/students";
}

async function loadStats() {
  try {
    const stats = await get("/api/stats");
    if (!stats) return;
    qs("#stat-users").textContent = stats.total_users ?? 0;
    qs("#stat-total").textContent = stats.total_students ?? 0;
    qs("#stat-classes").textContent = stats.total_classes ?? 0;
    qs("#stat-avg").textContent = stats.average_marks ?? 0;
    qs("#stat-failed").textContent = stats.failed_students ?? 0;
    renderTopPerformer(stats.top_performer);
  } catch (error) {
    showToast(error.message || "Failed to load stats", "error");
  }
}

function renderTopPerformer(top) {
  const banner = qs("#top-performer");
  if (!top) {
    banner.style.display = "none";
    return;
  }
  banner.style.display = "grid";
  banner.innerHTML = `
    <div>
      <span class="badge badge-excellent">Top Performer</span>
      <h2>${escapeHtml(top.name || "Unnamed student")}</h2>
      <p>${escapeHtml(top.class || "No class")} - ${escapeHtml(top.subject || "No subject")}</p>
    </div>
    <div class="top-score">${escapeHtml(top.marks ?? 0)}<small>/100</small></div>
  `;
}

function showLoading() {
  const grid = qs("#student-grid");
  qs("#empty-state").style.display = "none";
  grid.innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton-card"></div>').join("");
}

function showEmptyState() {
  qs("#student-grid").innerHTML = "";
  qs("#empty-state").style.display = "grid";
}

function hideEmptyState() {
  qs("#empty-state").style.display = "none";
}

async function loadStudents(name = "", classFilter = "") {
  showLoading();
  try {
    const data = await get(buildStudentEndpoint(name, classFilter));
    const students = data?.students || [];
    state.students = students;
    renderStudentCards(students);
  } catch (error) {
    qs("#student-grid").innerHTML = "";
    showToast(error.message || "Failed to load students", "error");
  }
}

function renderStudentCards(students) {
  if (!students.length) {
    showEmptyState();
    return;
  }
  hideEmptyState();
  qs("#student-grid").innerHTML = students
    .map((student, index) => renderStudentCard(student, index))
    .join("");
}

function renderStudentCard(student, index) {
  const status = getStatusInfo(student.marks);
  return `
    <article class="student-card" data-student-id="${escapeHtml(student.id)}" style="animation-delay:${index * 50}ms">
      <div class="student-top">
        <div>
          <div class="student-name">${escapeHtml(student.name)}</div>
          <div class="student-email">${escapeHtml(student.email)}</div>
        </div>
        <span class="badge ${status.className}">${status.label}</span>
      </div>
      <div class="student-tags">
        <span class="class-badge">${escapeHtml(student.class)}</span>
        <span class="subject-tag">${escapeHtml(student.subject)}</span>
      </div>
      <div class="marks-row">
        <div class="marks-number">${escapeHtml(student.marks)}<small>/100</small></div>
        <span class="badge badge-neutral">Marks</span>
      </div>
      <div class="card-actions">
        <button class="icon-btn" type="button" data-action="edit" data-id="${escapeHtml(student.id)}" aria-label="Edit ${escapeHtml(student.name)}" title="Edit student">${icons.edit}</button>
        <button class="icon-btn danger" type="button" data-action="delete" data-id="${escapeHtml(student.id)}" aria-label="Delete ${escapeHtml(student.name)}" title="Delete student">${icons.trash}</button>
      </div>
    </article>
  `;
}

async function populateClassFilter() {
  try {
    const currentValue = qs("#class-filter").value;
    const data = await get("/api/students");
    const classes = [...new Set((data?.students || []).map((student) => student.class).filter(Boolean))].sort();
    qs("#class-filter").innerHTML = '<option value="">All Classes</option>' + classes
      .map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`)
      .join("");
    qs("#class-filter").value = classes.includes(currentValue) ? currentValue : "";
  } catch {
    showToast("Class filter could not be refreshed", "error");
  }
}

function openModal() {
  state.lastFocused = document.activeElement;
  qs("#modal").style.display = "grid";
  document.body.style.overflow = "hidden";
  setTimeout(() => qs("#field-name").focus(), 20);
}

function closeModal() {
  qs("#modal").style.display = "none";
  document.body.style.overflow = "";
  qs("#student-form").reset();
  qs("#form-error").style.display = "none";
  state.editingStudentId = null;
  if (state.lastFocused) state.lastFocused.focus();
}

function openAddModal() {
  state.editingStudentId = null;
  qs("#modal-title").textContent = "Add Student";
  qs("#form-save").textContent = "Save Student";
  qs("#field-password").required = true;
  qs("#field-password").placeholder = "Demo credential - e.g. STU2026001";
  qs("#student-form").reset();
  openModal();
}

function openEditModal(studentId) {
  const student = state.students.find((item) => item.id === studentId);
  if (!student) {
    showToast("Student was not found in the current list", "error");
    return;
  }
  state.editingStudentId = studentId;
  qs("#modal-title").textContent = "Edit Student";
  qs("#form-save").textContent = "Update Student";
  qs("#field-name").value = student.name || "";
  qs("#field-email").value = student.email || "";
  qs("#field-password").value = "";
  qs("#field-password").required = false;
  qs("#field-password").placeholder = "Leave blank to keep existing demo credential";
  qs("#field-class").value = student.class || "";
  qs("#field-subject").value = student.subject || "";
  qs("#field-marks").value = student.marks ?? "";
  openModal();
}

function validateStudentForm(payload) {
  if (!payload.name || !payload.email || !payload.class || !payload.subject) {
    return "Name, email, class, and subject are required";
  }
  if (!state.editingStudentId && !payload.password) {
    return "Demo credential is required for new students";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    return "Enter a valid email address";
  }
  if (!Number.isInteger(payload.marks) || payload.marks < 0 || payload.marks > 100) {
    return "Marks must be a whole number from 0 to 100";
  }
  return "";
}

async function saveStudent() {
  const formError = qs("#form-error");
  const saveButton = qs("#form-save");
  const payload = {
    name: qs("#field-name").value.trim(),
    email: qs("#field-email").value.trim(),
    password: qs("#field-password").value.trim(),
    class: qs("#field-class").value.trim(),
    subject: qs("#field-subject").value.trim(),
    marks: Number(qs("#field-marks").value),
  };

  const validationError = validateStudentForm(payload);
  if (validationError) {
    formError.textContent = validationError;
    formError.style.display = "block";
    return;
  }

  if (state.editingStudentId && !payload.password) {
    delete payload.password;
  }

  formError.style.display = "none";
  saveButton.disabled = true;
  saveButton.textContent = state.editingStudentId ? "Updating..." : "Saving...";

  try {
    const response = state.editingStudentId
      ? await put(`/api/students/${state.editingStudentId}`, payload)
      : await post("/api/students", payload);
    closeModal();
    showToast(response.message || "Student saved successfully", "success");
    const filters = getFilters();
    await Promise.all([
      loadStudents(filters.name, filters.classFilter),
      populateClassFilter(),
      loadStats(),
    ]);
  } catch (error) {
    formError.textContent = error.message || "Student could not be saved";
    formError.style.display = "block";
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = state.editingStudentId ? "Update Student" : "Save Student";
  }
}

function deleteStudent(studentId) {
  const student = state.students.find((item) => item.id === studentId);
  state.pendingDeleteId = studentId;
  qs("#confirm-message").textContent = `Are you sure you want to delete ${student?.name || "this student"}? This action cannot be undone.`;
  qs("#confirm-modal").style.display = "grid";
}

function closeConfirm() {
  qs("#confirm-modal").style.display = "none";
  state.pendingDeleteId = null;
  state.pendingUserDeleteId = null;
  qs("#confirm-delete").dataset.mode = "";
  qs("#confirm-delete").textContent = "Delete";
}

async function confirmDelete() {
  if (qs("#confirm-delete").dataset.mode === "user") {
    await confirmUserDelete();
    return;
  }
  if (!state.pendingDeleteId) return;
  const deleteId = state.pendingDeleteId;
  qs("#confirm-delete").disabled = true;
  qs("#confirm-delete").textContent = "Deleting...";
  try {
    const response = await del(`/api/students/${deleteId}`);
    closeConfirm();
    showToast(response.message || "Student deleted successfully", "success");
    const filters = getFilters();
    await Promise.all([
      loadStudents(filters.name, filters.classFilter),
      populateClassFilter(),
      loadStats(),
    ]);
  } catch (error) {
    showToast(error.message || "Student could not be deleted", "error");
  } finally {
    qs("#confirm-delete").disabled = false;
    qs("#confirm-delete").textContent = "Delete";
  }
}

async function confirmUserDelete() {
  if (!state.pendingUserDeleteId) return;
  const userId = state.pendingUserDeleteId;
  qs("#confirm-delete").disabled = true;
  qs("#confirm-delete").textContent = "Removing...";
  try {
    const response = await del(`/api/users/${userId}`);
    closeConfirm();
    showToast(
      response.email_sent ? "User removed and email sent" : "User removed. Configure SMTP to send emails.",
      response.email_sent ? "success" : "info"
    );
    await Promise.all([loadUsers(), loadStats(), loadStudents()]);
  } catch (error) {
    showToast(error.message || "User could not be removed", "error");
  } finally {
    qs("#confirm-delete").disabled = false;
    qs("#confirm-delete").textContent = "Delete";
  }
}

async function loadUsers() {
  const body = qs("#users-table-body");
  body.innerHTML = '<tr><td colspan="7">Loading users...</td></tr>';
  try {
    const data = await get("/api/users");
    renderUsers(data?.users || []);
    state.usersLoaded = true;
  } catch (error) {
    body.innerHTML = `<tr><td colspan="7">${escapeHtml(error.message || "Could not load users")}</td></tr>`;
    showToast(error.message || "Could not load users", "error");
  }
}

function renderUsers(users) {
  const body = qs("#users-table-body");
  if (!users.length) {
    body.innerHTML = '<tr><td colspan="7">No users have logged in yet.</td></tr>';
    return;
  }
  const currentUserId = state.auth?.id;
  body.innerHTML = users.map((user) => `
    <tr>
      <td>
        <div class="user-cell">
          <strong>${escapeHtml(user.name || "Unnamed user")}</strong>
          <span>${escapeHtml(user.email)}</span>
        </div>
      </td>
      <td><span class="badge badge-neutral">${escapeHtml(user.role)}</span></td>
      <td><span class="badge badge-provider">${escapeHtml(user.auth_provider || "email")}</span></td>
      <td>${escapeHtml(formatDate(user.last_login_at))}</td>
      <td><span class="badge badge-excellent">${escapeHtml(user.status || "active")}</span></td>
      <td>${escapeHtml(formatDate(user.created_at))}</td>
      <td>
        ${user.role === "student" && user.id !== currentUserId ? `<button class="btn-danger btn-small" type="button" data-user-remove="${escapeHtml(user.id)}" data-user-email="${escapeHtml(user.email)}">Remove</button>` : '<span class="badge badge-neutral">Protected</span>'}
      </td>
    </tr>
  `).join("");
}

function removeUser(userId, email) {
  state.pendingUserDeleteId = userId;
  qs("#confirm-message").textContent = `Remove ${email} from EduTrack? This deletes the profile, linked student record, and Supabase Auth login. A notification email will be sent if SMTP is configured.`;
  qs("#confirm-delete").dataset.mode = "user";
  qs("#confirm-delete").textContent = "Remove User";
  qs("#confirm-modal").style.display = "grid";
}

function clearFilters() {
  qs("#search-input").value = "";
  qs("#class-filter").value = "";
  loadStudents();
}

function showToast(message, type = "info") {
  const container = qs("#toast-container");
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(110%)";
    setTimeout(() => toast.remove(), 220);
  }, 3000);
}

function trapModalFocus(event) {
  if (event.key !== "Tab" || qs("#modal").style.display === "none") return;
  const focusables = qs("#modal").querySelectorAll("button, input, select, textarea, [href]");
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function attachEvents() {
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.addEventListener("click", (event) => {
      event.preventDefault();
      showSection(item.dataset.section);
    });
  });

  qs("#search-input").addEventListener("input", () => {
    clearTimeout(state.searchTimer);
    state.searchTimer = setTimeout(() => {
      const filters = getFilters();
      loadStudents(filters.name, filters.classFilter);
    }, 300);
  });

  qs("#class-filter").addEventListener("change", () => {
    const filters = getFilters();
    loadStudents(filters.name, filters.classFilter);
  });

  qs("#clear-filters").addEventListener("click", clearFilters);
  qs("#add-student-btn").addEventListener("click", openAddModal);
  qs("#add-student-inline-btn").addEventListener("click", openAddModal);
  qs("#empty-add-btn").addEventListener("click", openAddModal);
  qs("#modal-close").addEventListener("click", closeModal);
  qs("#modal-cancel").addEventListener("click", closeModal);
  qs("#student-form").addEventListener("submit", (event) => {
    event.preventDefault();
    saveStudent();
  });
  qs("#student-grid").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    if (button.dataset.action === "edit") openEditModal(button.dataset.id);
    if (button.dataset.action === "delete") deleteStudent(button.dataset.id);
  });
  qs("#confirm-cancel").addEventListener("click", closeConfirm);
  qs("#confirm-delete").addEventListener("click", confirmDelete);
  qs("#logout-btn").addEventListener("click", () => signOut());
  qs("#mobile-logout-btn").addEventListener("click", () => signOut());
  qs("#refresh-users-btn").addEventListener("click", loadUsers);
  qs("#users-table-body").addEventListener("click", (event) => {
    const button = event.target.closest("[data-user-remove]");
    if (!button) return;
    removeUser(button.dataset.userRemove, button.dataset.userEmail);
  });

  document.querySelectorAll(".nav-jump").forEach((item) => {
    item.addEventListener("click", (event) => {
      event.preventDefault();
      showSection(item.dataset.section);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (qs("#modal").style.display !== "none") closeModal();
      if (qs("#confirm-modal").style.display !== "none") closeConfirm();
    }
    trapModalFocus(event);
  });
}

async function init() {
  state.auth = requireAuth(["admin", "teacher"], "login.html?portal=admin");
  if (!state.auth) return;
  window.showToast = showToast;
  setUserChrome(state.auth);
  attachEvents();
  showSection("overview");
  await Promise.all([loadStats(), loadStudents(), populateClassFilter()]);
}

document.addEventListener("DOMContentLoaded", init);
