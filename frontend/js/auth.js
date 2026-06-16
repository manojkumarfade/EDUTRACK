export const AUTH_KEY = "edutrack_auth";
export const API_BASE_URL = window.EDUTRACK_API_BASE_URL || "http://localhost:8000";

let activeSync = null;

export function initSupabase() {
  if (!window.supabase) {
    throw new Error("Supabase SDK is not loaded");
  }
  if (!window.EDUTRACK_SUPABASE_URL || !window.EDUTRACK_SUPABASE_ANON_KEY) {
    throw new Error("Supabase frontend configuration is missing");
  }
  if (
    window.EDUTRACK_SUPABASE_URL.includes("your-project-id") ||
    window.EDUTRACK_SUPABASE_ANON_KEY.includes("your-anon-key")
  ) {
    throw new Error("Supabase frontend config still has placeholders. Add your real Project URL and anon public key in login.html.");
  }
  return window.supabase.createClient(
    window.EDUTRACK_SUPABASE_URL,
    window.EDUTRACK_SUPABASE_ANON_KEY
  );
}

export function getStoredAuth() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEY) || "{}");
  } catch {
    localStorage.removeItem(AUTH_KEY);
    return {};
  }
}

export function persistAuth(session, profile) {
  localStorage.setItem(
    AUTH_KEY,
    JSON.stringify({
      token: session.access_token,
      role: profile.role,
      email: profile.email || session.user?.email || "",
      name: profile.name || session.user?.user_metadata?.full_name || session.user?.email || "",
    })
  );
}

export function getPortalIntent() {
  const params = new URLSearchParams(window.location.search);
  const portal = params.get("portal") || window.EDUTRACK_PORTAL || "auto";
  return ["admin", "student"].includes(portal) ? portal : "auto";
}

function getCurrentRedirectUrl() {
  return `${window.location.origin}${window.location.pathname}${window.location.search}`;
}

function portalAccessError(role, portalIntent) {
  if (portalIntent === "admin" && role !== "admin" && role !== "teacher") {
    return "This account is registered as a student. Use Student Login, or ask an admin to promote this profile to admin/teacher in Supabase.";
  }
  if (portalIntent === "student" && (role === "admin" || role === "teacher")) {
    return "This account is an institute/admin account. Use Institute/Admin Login.";
  }
  return "";
}

export function redirectForRole(role) {
  if (role === "admin" || role === "teacher") {
    window.location.href = "dashboard.html";
    return;
  }
  window.location.href = "student.html";
}

export async function syncUser(token, authProvider = "email") {
  const response = await fetch(`${API_BASE_URL}/api/sync-user`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ auth_provider: authProvider }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || "Could not sync user profile");
  }
  return data;
}

export function inferAuthProvider(session, fallback = "email") {
  const provider = session?.user?.app_metadata?.provider;
  return provider === "google" ? "google" : fallback;
}

export async function completeAuth(session, provider = "email", portalIntent = getPortalIntent()) {
  if (!session?.access_token) {
    throw new Error("No active session was returned");
  }

  if (activeSync) {
    return activeSync;
  }

  activeSync = syncUser(session.access_token, inferAuthProvider(session, provider))
    .then((profile) => {
      const accessError = portalAccessError(profile.role, portalIntent);
      if (accessError) {
        throw new Error(accessError);
      }
      persistAuth(session, profile);
      redirectForRole(profile.role);
      return profile;
    })
    .finally(() => {
      activeSync = null;
    });

  return activeSync;
}

export async function signInWithGoogle(supabaseClient) {
  return supabaseClient.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: getCurrentRedirectUrl(),
    },
  });
}

export async function signInWithPassword(supabaseClient, email, password) {
  return supabaseClient.auth.signInWithPassword({ email, password });
}

export async function signUpWithPassword(supabaseClient, name, email, password) {
  return supabaseClient.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: name,
        name,
      },
      emailRedirectTo: getCurrentRedirectUrl(),
    },
  });
}

export async function signInWithMagicLink(supabaseClient, email) {
  return supabaseClient.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: getCurrentRedirectUrl(),
    },
  });
}

export async function signOut(supabaseClient = null) {
  try {
    if (supabaseClient?.auth) {
      await supabaseClient.auth.signOut();
    }
  } catch {
    // Local logout still succeeds if the Supabase SDK is not loaded on this page.
  }
  localStorage.removeItem(AUTH_KEY);
  window.location.href = "index.html";
}

export function requireAuth(requiredRoles = null, loginTarget = "login.html") {
  const auth = getStoredAuth();
  if (!auth.token) {
    window.location.href = loginTarget;
    return null;
  }

  if (requiredRoles) {
    const allowed = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
    if (!allowed.includes(auth.role)) {
      window.location.href = auth.role === "student" ? "student.html" : "dashboard.html";
      return null;
    }
  }

  return auth;
}

function setAuthError(message, type = "error") {
  const error = document.getElementById("auth-error");
  if (!error) return;
  error.textContent = message;
  error.style.display = message ? "block" : "none";
  error.className = type === "success" ? "auth-error toast-success" : "auth-error";
}

function setButtonLoading(button, loading, text) {
  if (!button) return;
  if (loading) {
    button.dataset.originalText = button.innerHTML;
    button.disabled = true;
    button.innerHTML = text;
    return;
  }
  button.disabled = false;
  if (button.dataset.originalText) {
    button.innerHTML = button.dataset.originalText;
  }
}

function disableAuthControls() {
  document.querySelectorAll("button, input").forEach((control) => {
    control.disabled = true;
  });
}

function applyPortalCopy(portalIntent) {
  const title = document.getElementById("auth-title");
  const subtitle = document.getElementById("auth-subtitle");
  const googleText = document.getElementById("google-button-text");
  const contextNote = document.getElementById("auth-context-note");
  const adminLink = document.getElementById("portal-admin-link");
  const studentLink = document.getElementById("portal-student-link");

  adminLink?.classList.toggle("active", portalIntent === "admin");
  studentLink?.classList.toggle("active", portalIntent === "student");

  if (portalIntent === "admin") {
    if (title) title.textContent = "Institute/Admin Login";
    if (subtitle) subtitle.textContent = "Sign in with an admin or teacher account to manage students and users.";
    if (googleText) googleText.textContent = "Continue to Admin Portal";
    if (contextNote) contextNote.textContent = "Only profiles with role admin or teacher can enter this portal.";
    return;
  }

  if (portalIntent === "student") {
    if (title) title.textContent = "Student Login";
    if (subtitle) subtitle.textContent = "Sign in with the same email used in your student academic record.";
    if (googleText) googleText.textContent = "Continue to Student Portal";
    if (contextNote) contextNote.textContent = "Student accounts open the read-only portal for their own record.";
    return;
  }

  if (title) title.textContent = "Welcome back";
  if (subtitle) subtitle.textContent = "Sign in to manage your institute or view your student record.";
  if (googleText) googleText.textContent = "Continue with Google";
  if (contextNote) contextNote.textContent = "EduTrack checks your saved profile role after login and sends you to the right portal.";
}

function switchAuthMode(mode) {
  const loginTab = document.getElementById("auth-tab-login");
  const signupTab = document.getElementById("auth-tab-signup");
  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");

  loginTab?.classList.toggle("active", mode === "login");
  signupTab?.classList.toggle("active", mode === "signup");
  if (loginForm) loginForm.style.display = mode === "login" ? "grid" : "none";
  if (signupForm) signupForm.style.display = mode === "signup" ? "grid" : "none";
  setAuthError("");
}

export function initLoginPage() {
  const portalIntent = getPortalIntent();
  applyPortalCopy(portalIntent);

  let supabaseClient;
  try {
    supabaseClient = initSupabase();
  } catch (error) {
    setAuthError(error.message);
    disableAuthControls();
    return;
  }

  const googleButton = document.getElementById("google-login-btn");
  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  const magicForm = document.getElementById("magic-link-form");

  document.getElementById("auth-tab-login")?.addEventListener("click", () => switchAuthMode("login"));
  document.getElementById("auth-tab-signup")?.addEventListener("click", () => switchAuthMode("signup"));

  googleButton?.addEventListener("click", async () => {
    setAuthError("");
    setButtonLoading(googleButton, true, "Opening Google...");
    const { error } = await signInWithGoogle(supabaseClient);
    if (error) {
      setButtonLoading(googleButton, false);
      setAuthError(error.message);
    }
  });

  loginForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    setAuthError("");
    const button = loginForm.querySelector("button[type='submit']");
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    setButtonLoading(button, true, "Signing in...");
    const { data, error } = await signInWithPassword(supabaseClient, email, password);
    if (error) {
      setButtonLoading(button, false);
      setAuthError(error.message);
      return;
    }
    try {
      await completeAuth(data.session, "email", portalIntent);
    } catch (authError) {
      setButtonLoading(button, false);
      setAuthError(authError.message);
    }
  });

  signupForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    setAuthError("");
    const button = signupForm.querySelector("button[type='submit']");
    const name = document.getElementById("signup-name").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;
    setButtonLoading(button, true, "Creating account...");
    const { data, error } = await signUpWithPassword(supabaseClient, name, email, password);
    if (error) {
      setButtonLoading(button, false);
      setAuthError(error.message);
      return;
    }
    if (!data.session) {
      setButtonLoading(button, false);
      setAuthError("Account created. Check your inbox to confirm your email.", "success");
      return;
    }
    try {
      await completeAuth(data.session, "email", portalIntent);
    } catch (authError) {
      setButtonLoading(button, false);
      setAuthError(authError.message);
    }
  });

  magicForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    setAuthError("");
    const button = magicForm.querySelector("button[type='submit']");
    const email = document.getElementById("magic-email").value.trim();
    setButtonLoading(button, true, "Sending link...");
    const { error } = await signInWithMagicLink(supabaseClient, email);
    setButtonLoading(button, false);
    if (error) {
      setAuthError(error.message);
      return;
    }
    setAuthError("Email sent. Check your inbox for the magic link.", "success");
  });

  supabaseClient.auth.onAuthStateChange(async (event, session) => {
    if (!session || event === "SIGNED_OUT") return;
    const stored = getStoredAuth();
    if (stored.token && event === "INITIAL_SESSION") {
      redirectForRole(stored.role);
      return;
    }
    if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") {
      try {
        await completeAuth(session, inferAuthProvider(session), portalIntent);
      } catch (error) {
        setAuthError(error.message);
      }
    }
  });
}
