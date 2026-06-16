import { requireAuth, signOut } from "./auth.js";
import { get } from "./api.js";
import { API_BASE_URL, getStoredAuth } from "./auth.js";

const studentDashboardData = {
  attendance: 92,
  gpa: "8.4",
  pendingDues: 12500,
  nextDeadline: "2026-07-02T09:00:00",
  schedule: [
    { title: "Mathematics Lecture", type: "Class", date: "Jun 18", time: "09:30 AM" },
    { title: "Physics Lab Session", type: "Lab", date: "Jun 19", time: "02:00 PM" },
    { title: "Midterm Exam", type: "Exam", date: "Jul 02", time: "09:00 AM" },
    { title: "Institute Holiday", type: "Holiday", date: "Jul 06", time: "All day" },
  ],
  invoices: [
    { label: "Term 1 Tuition", amount: "₹12,500", status: "Pending" },
    { label: "Lab Fee", amount: "₹2,000", status: "Paid" },
  ],
  announcements: [
    "Midterm exam timetable will be published this week.",
    "Upload caste, income, and marks memo PDFs before document verification.",
    "Library orientation is scheduled for Friday at 4:00 PM.",
  ],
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

function getStatusInfo(marks) {
  const score = Number(marks);
  if (score >= 75) {
    return {
      label: "Excellent",
      className: "badge-excellent",
      message: "Keep it up. Your performance is leading the class.",
    };
  }
  if (score >= 40) {
    return {
      label: "Pass",
      className: "badge-pass",
      message: "You are on track. A little consistency can push this higher.",
    };
  }
  return {
    label: "Needs Improvement",
    className: "badge-needs-improvement",
    message: "Room to grow. Focused practice can turn this around.",
  };
}

function daysUntil(dateValue) {
  const diff = new Date(dateValue).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

function renderDashboardWidgets(student = {}) {
  const marks = Number(student.marks || 0);
  const status = getStatusInfo(marks);
  const deadlineDays = daysUntil(studentDashboardData.nextDeadline);
  return `
    <section class="student-widgets" aria-label="Student dashboard overview">
      <article class="student-widget">
        <span>Current Marks</span>
        <strong>${escapeHtml(student.marks ?? "--")}<small>/100</small></strong>
        <p class="${status.className}">${status.label}</p>
      </article>
      <article class="student-widget">
        <span>Attendance</span>
        <strong>${studentDashboardData.attendance}<small>%</small></strong>
        <p>Daily attendance tracker</p>
      </article>
      <article class="student-widget">
        <span>GPA</span>
        <strong>${studentDashboardData.gpa}</strong>
        <p>Estimated term GPA</p>
      </article>
      <article class="student-widget">
        <span>Next Deadline</span>
        <strong>${deadlineDays}<small>days</small></strong>
        <p>Midterm exam countdown</p>
      </article>
    </section>

    <section class="student-info-grid">
      <article class="student-info-panel">
        <h3>Academic Calendar & Schedule</h3>
        <div class="schedule-list">
          ${studentDashboardData.schedule.map((item) => `
            <div class="schedule-item">
              <div><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.type)}</span></div>
              <div><b>${escapeHtml(item.date)}</b><span>${escapeHtml(item.time)}</span></div>
            </div>
          `).join("")}
        </div>
      </article>
      <article class="student-info-panel">
        <h3>Fee Management</h3>
        <div class="fee-summary">
          <span>Pending dues</span>
          <strong>₹${studentDashboardData.pendingDues.toLocaleString("en-IN")}</strong>
          <button class="btn-primary" type="button">Pay Now</button>
        </div>
        ${studentDashboardData.invoices.map((invoice) => `
          <div class="schedule-item">
            <div><strong>${escapeHtml(invoice.label)}</strong><span>Invoice</span></div>
            <div><b>${escapeHtml(invoice.amount)}</b><span>${escapeHtml(invoice.status)}</span></div>
          </div>
        `).join("")}
      </article>
      <article class="student-info-panel">
        <h3>Announcements & Notifications</h3>
        <div class="announcement-list">
          ${studentDashboardData.announcements.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}
        </div>
      </article>
    </section>
  `;
}

function renderEmpty(auth) {
  qs("#student-record").innerHTML = `
    <div class="empty-state student-empty" style="display:grid">
      <svg viewBox="0 0 160 120" fill="none" aria-hidden="true">
        <rect x="28" y="18" width="104" height="76" rx="12" fill="currentColor" opacity="0.1"/>
        <path d="M42 76h76M42 54h76M42 32h52" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
      </svg>
      <h3>Add your student details</h3>
      <p>${escapeHtml(auth.email)} is signed in. Submit your academic details and PDF files to create your student record.</p>
    </div>
    ${renderDashboardWidgets({})}
    ${renderStudentForm({ name: auth.name || "", email: auth.email, class: "", subject: "", marks: "" }, "Submit Details")}
  `;
  attachStudentForm();
}

function renderRecord(student) {
  const status = getStatusInfo(student.marks);
  const gauge = Math.max(0, Math.min(100, Number(student.marks || 0)));
  qs("#student-record").innerHTML = `
    <div class="student-record-view">
      <div class="record-list">
        <div class="record-item"><span>Name</span><strong>${escapeHtml(student.name)}</strong></div>
        <div class="record-item"><span>Email</span><strong>${escapeHtml(student.email)}</strong></div>
        <div class="record-item"><span>Class</span><strong>${escapeHtml(student.class)}</strong></div>
        <div class="record-item"><span>Subject</span><strong>${escapeHtml(student.subject)}</strong></div>
        <div class="record-item"><span>Status</span><strong><span class="badge ${status.className}">${status.label}</span></strong></div>
        ${renderDocumentLink("Resume", student.resume_url)}
        ${renderDocumentLink("Caste Certificate", student.caste_certificate_url)}
        ${renderDocumentLink("Income Certificate", student.income_certificate_url)}
        ${renderDocumentLink("Marks Memo", student.marks_memo_url)}
        ${renderDocumentLink("Other Document", student.other_document_url || student.document_url)}
      </div>
      <aside class="marks-gauge">
        <div class="gauge-circle" style="--gauge:${gauge}%">
          <div class="gauge-inner">${escapeHtml(student.marks)}</div>
        </div>
        <span class="badge ${status.className}">${status.label}</span>
        <p>${status.message}</p>
      </aside>
    </div>
    ${renderDashboardWidgets(student)}
    ${renderStudentForm(student, "Update Details")}
  `;
  attachStudentForm();
}

function renderDocumentLink(label, url) {
  return `<div class="record-item"><span>${escapeHtml(label)}</span><strong>${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">Open PDF</a>` : "Not uploaded"}</strong></div>`;
}

function renderStudentForm(student, buttonText) {
  return `
    <form class="student-submit-form" id="student-details-form">
      <h3>Student Details</h3>
      <div class="form-row">
        <div class="form-group">
          <label for="student-field-name">Full name</label>
          <input id="student-field-name" name="name" type="text" value="${escapeHtml(student.name || "")}" required>
        </div>
        <div class="form-group">
          <label for="student-field-email">Email</label>
          <input id="student-field-email" type="email" value="${escapeHtml(student.email || "")}" disabled>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="student-field-class">Class</label>
          <input id="student-field-class" name="class" type="text" value="${escapeHtml(student.class || "")}" placeholder="10A or CS-3B" required>
        </div>
        <div class="form-group">
          <label for="student-field-subject">Subject</label>
          <input id="student-field-subject" name="subject" type="text" value="${escapeHtml(student.subject || "")}" placeholder="Mathematics" required>
        </div>
      </div>
      <div class="form-group">
        <label for="student-field-marks">Marks</label>
        <input id="student-field-marks" name="marks" type="number" min="0" max="100" step="1" value="${escapeHtml(student.marks ?? "")}" required>
      </div>
      <div class="form-row">
        ${renderFileInput("student-field-resume", "resume", "Resume PDF")}
        ${renderFileInput("student-field-marks-memo", "marks_memo", "Marks memo PDF")}
        ${renderFileInput("student-field-caste", "caste_certificate", "Caste certificate PDF")}
        ${renderFileInput("student-field-income", "income_certificate", "Income certificate PDF")}
        ${renderFileInput("student-field-other", "other_document", "Other supporting document PDF")}
      </div>
      <div class="form-error" id="student-form-error" style="display:none"></div>
      <div class="form-actions">
        <button class="btn-primary" id="student-form-save" type="submit">${buttonText}</button>
      </div>
    </form>
  `;
}

function renderFileInput(id, name, label) {
  return `
    <div class="form-group">
      <label for="${id}">${label}</label>
      <input id="${id}" name="${name}" type="file" accept="application/pdf,.pdf">
    </div>
  `;
}

function attachStudentForm() {
  qs("#student-details-form")?.addEventListener("submit", saveStudentDetails);
}

async function saveStudentDetails(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const errorBox = qs("#student-form-error");
  const saveButton = qs("#student-form-save");
  const auth = getStoredAuth();
  const formData = new FormData(form);

  errorBox.style.display = "none";
  saveButton.disabled = true;
  saveButton.textContent = "Saving...";

  try {
    const response = await fetch(`${API_BASE_URL}/api/student/me`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.token}`,
      },
      body: formData,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || "Could not save student details");
    }
    renderRecord(data.student);
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.style.display = "block";
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "Save Details";
  }
}

async function init() {
  const auth = requireAuth(null, "login.html?portal=student");
  if (!auth) return;
  if (auth.role === "admin" || auth.role === "teacher") {
    window.location.href = "dashboard.html";
    return;
  }

  qs("#portal-name").textContent = auth.name || auth.email;
  qs("#portal-email").textContent = auth.email;
  qs("#student-logout").addEventListener("click", () => signOut());

  try {
    const [profile, record] = await Promise.all([get("/api/me"), get("/api/student/me")]);
    qs("#portal-name").textContent = profile?.name || auth.name || auth.email;
    qs("#portal-email").textContent = profile?.email || auth.email;
    if (!record?.student) {
      renderEmpty(auth);
      return;
    }
    renderRecord(record.student);
  } catch (error) {
    qs("#student-record").innerHTML = `
      <div class="empty-state" style="display:grid">
        <h3>Could not load student record</h3>
        <p>${escapeHtml(error.message || "Please try again after the API is running.")}</p>
      </div>
    `;
  }
}

document.addEventListener("DOMContentLoaded", init);
