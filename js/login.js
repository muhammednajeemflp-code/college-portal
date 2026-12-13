import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCE2CRk2RSRoy_zclxZrDUleHy5H7mpg98",
  authDomain: "collge-68b3c.firebaseapp.com",
  projectId: "collge-68b3c",
  storageBucket: "collge-68b3c.firebasestorage.app",
  messagingSenderId: "1008428694968",
  appId: "1:1008428694968:web:a04c5527bc7c616272634d",
  measurementId: "G-PCTFE89RRZ"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const allowedSemesters = new Set([1, 2, 3, 4, 5, 6]);
const allowedDepartments = new Set(["CSE", "CE", "EEE", "ECE", "ME", "ARCH"]);
const allowedSexValues = new Set(["Female", "Male", "Other"]);
const emailStorageKey = "college-portal-email-link-email";
const pendingStorageKey = "college-portal-pending-auth";
const pendingLifetime = 60 * 60 * 1000;
const loginForm = document.querySelector("#login-form");
const signupForm = document.querySelector("#signup-form");
const emailLinkForm = document.querySelector("#email-link-form");
const loginButton = document.querySelector("#login-button");
const signupButton = document.querySelector("#signup-button");
const emailLinkButton = document.querySelector("#email-link-button");
const loginMessage = document.querySelector("#login-message");
const signupMessage = document.querySelector("#signup-message");
const emailLinkMessage = document.querySelector("#email-link-message");
const emailLinkPanel = document.querySelector("#email-link-panel");
const authTabs = document.querySelector(".auth-tabs");

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("is-error", isError);
}

function setActiveTab(tabName) {
  const isLogin = tabName === "login";
  const loginTab = document.querySelector("#login-tab");
  const signupTab = document.querySelector("#signup-tab");

  document.querySelector("#login-panel").hidden = !isLogin;
  document.querySelector("#signup-panel").hidden = isLogin;
  loginTab.classList.toggle("is-active", isLogin);
  signupTab.classList.toggle("is-active", !isLogin);
  loginTab.setAttribute("aria-selected", String(isLogin));
  signupTab.setAttribute("aria-selected", String(!isLogin));
}

function showEmailLinkPanel() {
  authTabs.hidden = true;
  document.querySelector("#login-panel").hidden = true;
  document.querySelector("#signup-panel").hidden = true;
  emailLinkPanel.hidden = false;
}

function showAuthForms() {
  authTabs.hidden = false;
  emailLinkPanel.hidden = true;
}

document.querySelector("#login-tab").addEventListener("click", () => setActiveTab("login"));
document.querySelector("#signup-tab").addEventListener("click", () => setActiveTab("signup"));

for (const selector of document.querySelectorAll(".semester-selector")) {
  const semesterInput = selector.nextElementSibling;
  for (const button of selector.querySelectorAll(".semester-button")) {
    button.addEventListener("click", () => {
      semesterInput.value = button.dataset.semester;
      for (const option of selector.querySelectorAll(".semester-button")) {
        const selected = option === button;
        option.classList.toggle("is-active", selected);
        option.setAttribute("aria-pressed", String(selected));
      }
    });
  }
}

function normalizeRegistrationNumber(value) {
  return value.trim().toUpperCase();
}

function isValidRegistrationNumber(value) {
  return /^[A-Z0-9._-]{2,40}$/.test(value);
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function readSignupDetails() {
  const formData = new FormData(signupForm);
  const fullName = String(formData.get("fullName") || "").trim();
  const department = String(formData.get("department") || "");
  const sex = String(formData.get("sex") || "");
  const semester = Number(formData.get("semester"));
  const registrationNumber = normalizeRegistrationNumber(String(formData.get("registrationNumber") || ""));
  const email = String(formData.get("email") || "").trim().toLowerCase();

  if (fullName.length < 2 || fullName.length > 100 || !/\p{L}/u.test(fullName) || /\p{C}/u.test(fullName)) {
    showMessage(signupMessage, "Enter a valid full name.", true);
    return null;
  }
  if (!allowedDepartments.has(department)) {
    showMessage(signupMessage, "Select your department.", true);
    return null;
  }
  if (!allowedSexValues.has(sex)) {
    showMessage(signupMessage, "Select your sex.", true);
    return null;
  }
  if (!allowedSemesters.has(semester)) {
    showMessage(signupMessage, "Select a semester from S1 to S6.", true);
    return null;
  }
  if (!isValidRegistrationNumber(registrationNumber)) {
    showMessage(signupMessage, "Enter a valid registration or admission number.", true);
    return null;
  }
  if (!isValidEmail(email)) {
    showMessage(signupMessage, "Enter a valid email address.", true);
    return null;
  }

  return { fullName, department, sex, semester, registrationNumber, email };
}

function readLoginDetails() {
  const formData = new FormData(loginForm);
  const department = String(formData.get("department") || "");
  const semester = Number(formData.get("semester"));
  const registrationNumber = normalizeRegistrationNumber(String(formData.get("registrationNumber") || ""));
  const email = String(formData.get("email") || "").trim().toLowerCase();

  if (!isValidEmail(email)) {
    showMessage(loginMessage, "Enter a valid email address.", true);
    return null;
  }
  if (!allowedDepartments.has(department)) {
    showMessage(loginMessage, "Select your department.", true);
    return null;
  }
  if (!allowedSemesters.has(semester)) {
    showMessage(loginMessage, "Select a semester from S1 to S6.", true);
    return null;
  }
  if (!isValidRegistrationNumber(registrationNumber)) {
    showMessage(loginMessage, "Enter a valid registration or admission number.", true);
    return null;
  }

  return { department, semester, registrationNumber, email };
}

function savePendingAuth(action, details, email) {
  localStorage.setItem(emailStorageKey, email);
  localStorage.setItem(pendingStorageKey, JSON.stringify({
    action,
    details,
    email,
    expiresAt: Date.now() + pendingLifetime
  }));
}

function readPendingAuth() {
  const rawPending = localStorage.getItem(pendingStorageKey);
  if (!rawPending) return null;

  try {
    const pending = JSON.parse(rawPending);
    if (
      !pending ||
      !["login", "signup"].includes(pending.action) ||
      !pending.details ||
      typeof pending.email !== "string" ||
      pending.expiresAt < Date.now()
    ) {
      localStorage.removeItem(pendingStorageKey);
      return null;
    }
    return pending;
  } catch {
    localStorage.removeItem(pendingStorageKey);
    return null;
  }
}

function clearPendingAuth() {
  localStorage.removeItem(emailStorageKey);
  localStorage.removeItem(pendingStorageKey);
}

function populateForm(form, details) {
  for (const [name, value] of Object.entries(details)) {
    const field = form.elements.namedItem(name);
    if (field && typeof value === "string") field.value = value;
  }

  if (Number.isInteger(details.semester)) {
    const semesterInput = form.elements.namedItem("semester");
    const selector = semesterInput && semesterInput.previousElementSibling;
    if (semesterInput && selector) {
      semesterInput.value = String(details.semester);
      for (const button of selector.querySelectorAll(".semester-button")) {
        const selected = Number(button.dataset.semester) === details.semester;
        button.classList.toggle("is-active", selected);
        button.setAttribute("aria-pressed", String(selected));
      }
    }
  }
}

async function sendEmailLink(action, details, email, button, messageElement) {
  savePendingAuth(action, details, email);
  button.disabled = true;
  showMessage(messageElement, `Sending a secure sign-in link to ${email}...`);

  try {
    await sendSignInLinkToEmail(auth, email, {
      url: `${window.location.origin}${window.location.pathname}`,
      handleCodeInApp: true
    });
    showMessage(messageElement, `Check ${email} for your secure sign-in link. Open it in this browser to continue.`);
  } catch (error) {
    clearPendingAuth();
    showMessage(messageElement, `Could not send the sign-in link: ${error.message}`, true);
  } finally {
    button.disabled = false;
  }
}

async function createStudentProfile(details, user) {
  if (!user || user.email.toLowerCase() !== details.email) {
    showMessage(signupMessage, "Verify the same email address you entered for sign-up.", true);
    return false;
  }

  try {
    const profileRef = doc(db, "users", user.uid);
    const claimRef = doc(db, "registrationClaims", details.registrationNumber);
    const [existingProfile, existingClaim] = await Promise.all([
      getDoc(profileRef),
      getDoc(claimRef)
    ]);

    if (existingProfile.exists()) {
      showMessage(signupMessage, "A profile already exists for this email. Use the Login tab.", true);
      return false;
    }
    if (existingClaim.exists()) {
      showMessage(signupMessage, "That Registration Number is already registered. Check it and try again.", true);
      return false;
    }

    const batch = writeBatch(db);
    batch.set(profileRef, {
      fullName: details.fullName,
      department: details.department,
      sex: details.sex,
      semester: details.semester,
      registrationNumber: details.registrationNumber,
      email: user.email,
      role: "student",
      createdAt: serverTimestamp()
    });
    batch.set(claimRef, {
      registrationNumber: details.registrationNumber,
      createdAt: serverTimestamp()
    });
    await batch.commit();
    window.location.href = "dashboard.html";
    return true;
  } catch (error) {
    if (error.code === "permission-denied") {
      showMessage(signupMessage, "The Registration Number may already be registered, or Firestore denied the profile. Check the number and try again.", true);
    } else {
      showMessage(signupMessage, `Could not create the student profile: ${error.message}`, true);
    }
    return false;
  }
}

async function authenticateStudent(details, user) {
  if (!user || user.email.toLowerCase() !== details.email) {
    showMessage(loginMessage, "Verify the same email address you entered for login.", true);
    return false;
  }

  try {
    const profileSnapshot = await getDoc(doc(db, "users", user.uid));
    if (!profileSnapshot.exists()) {
      showMessage(loginMessage, "No student profile is linked to this email. Sign up or contact the college office.", true);
      return false;
    }

    const profile = profileSnapshot.data();
    if (profile.role === "admin") {
      window.location.href = "admin.html";
      return true;
    }
    if (profile.role !== "student") {
      showMessage(loginMessage, "This account does not have portal access. Contact the college office.", true);
      return false;
    }

    const mismatches = [];
    if (String(profile.registrationNumber || "").trim().toUpperCase() !== details.registrationNumber) {
      mismatches.push("registration number");
    }
    if (String(profile.department || "").trim().toUpperCase() !== details.department) {
      mismatches.push("department");
    }
    if (Number(profile.semester) !== details.semester) mismatches.push("semester");

    if (mismatches.length > 0) {
      showMessage(loginMessage, `Your ${mismatches.join(", ")} do not match the student record. Check your details or contact the college office.`, true);
      return false;
    }

    window.location.href = "dashboard.html";
    return true;
  } catch (error) {
    showMessage(loginMessage, `Could not verify your student profile: ${error.message}`, true);
    return false;
  }
}

async function processPendingAuth(user) {
  const pending = readPendingAuth();
  clearPendingAuth();
  showAuthForms();

  if (!pending) {
    setActiveTab("login");
    document.querySelector("#login-email").value = user.email || "";
    document.querySelector("#signup-email").value = user.email || "";
    showMessage(loginMessage, "Email verified. Enter your student details and select LOGIN, or create a profile with SIGN UP.");
    return;
  }

  const form = pending.action === "signup" ? signupForm : loginForm;
  populateForm(form, pending.details);
  setActiveTab(pending.action);

  if (pending.email !== user.email.toLowerCase()) {
    const messageElement = pending.action === "signup" ? signupMessage : loginMessage;
    showMessage(messageElement, "The verified email does not match the address used to request the link. Try again.", true);
    return;
  }

  if (pending.action === "signup") {
    await createStudentProfile(pending.details, user);
  } else {
    await authenticateStudent(pending.details, user);
  }
}

async function completeEmailLink(email) {
  emailLinkButton.disabled = true;
  showMessage(emailLinkMessage, "Verifying your email...");

  try {
    const credential = await signInWithEmailLink(auth, email, window.location.href);
    history.replaceState({}, document.title, window.location.pathname);
    document.querySelector("#email-link-address").value = "";
    await processPendingAuth(credential.user);
  } catch (error) {
    showMessage(emailLinkMessage, `Could not complete email sign-in: ${error.message}`, true);
  } finally {
    emailLinkButton.disabled = false;
  }
}

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const details = readSignupDetails();
  if (!details) return;

  signupButton.disabled = true;
  try {
    const user = auth.currentUser;
    if (user && user.email.toLowerCase() === details.email) {
      await createStudentProfile(details, user);
      return;
    }
    if (user) await signOut(auth);
    await sendEmailLink("signup", details, details.email, signupButton, signupMessage);
  } catch (error) {
    showMessage(signupMessage, `Could not start sign-up: ${error.message}`, true);
  } finally {
    signupButton.disabled = false;
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const details = readLoginDetails();
  if (!details) return;

  loginButton.disabled = true;
  try {
    const user = auth.currentUser;
    if (user && user.email.toLowerCase() === details.email) {
      await authenticateStudent(details, user);
      return;
    }
    if (user) await signOut(auth);
    await sendEmailLink("login", details, details.email, loginButton, loginMessage);
  } catch (error) {
    showMessage(loginMessage, `Could not start login: ${error.message}`, true);
  } finally {
    loginButton.disabled = false;
  }
});

emailLinkForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = String(new FormData(emailLinkForm).get("email") || "").trim().toLowerCase();
  if (!isValidEmail(email)) {
    showMessage(emailLinkMessage, "Enter a valid email address.", true);
    return;
  }
  await completeEmailLink(email);
});

if (isSignInWithEmailLink(auth, window.location.href)) {
  showEmailLinkPanel();
  const savedEmail = localStorage.getItem(emailStorageKey);
  if (savedEmail) {
    document.querySelector("#email-link-address").value = savedEmail;
    void completeEmailLink(savedEmail);
  }
}
