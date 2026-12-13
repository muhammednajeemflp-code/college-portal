import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, doc, getDoc, getDocs, getFirestore, query, where } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getBlob, getStorage, ref } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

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
const storage = getStorage(app);

const root = document.documentElement;
const themeButton = document.querySelector("#theme-toggle");
const savedTheme = localStorage.getItem("college-portal-theme");
if (savedTheme === "light" || savedTheme === "dark") root.dataset.theme = savedTheme;

function updateThemeButton() {
  const isLight = root.dataset.theme === "light";
  themeButton.textContent = isLight ? "Use dark theme" : "Use light theme";
  themeButton.setAttribute("aria-label", isLight ? "Switch to dark theme" : "Switch to light theme");
}

themeButton.addEventListener("click", () => {
  const nextTheme = root.dataset.theme === "light" ? "dark" : "light";
  root.dataset.theme = nextTheme;
  localStorage.setItem("college-portal-theme", nextTheme);
  updateThemeButton();
});
updateThemeButton();

const categories = ["Notes", "Assignments", "Model Questions", "Answer Keys", "Architecture Work"];
const tabsElement = document.querySelector("#category-tabs");
const listElement = document.querySelector("#resource-list");
const messageElement = document.querySelector("#dashboard-message");
const contextElement = document.querySelector("#student-context");
const userLabel = document.querySelector("#user-label");
const signOutButton = document.querySelector("#sign-out");
let studentProfile;
let activeCategory = categories[0];

function showMessage(message, isError = false) {
  messageElement.textContent = message;
  messageElement.classList.toggle("is-error", isError);
}

function makeTab(category) {
  const button = document.createElement("button");
  button.className = "tab-button";
  button.type = "button";
  button.role = "tab";
  button.textContent = category;
  button.setAttribute("aria-selected", String(category === activeCategory));
  button.classList.toggle("is-active", category === activeCategory);
  button.addEventListener("click", () => {
    activeCategory = category;
    for (const tab of tabsElement.querySelectorAll(".tab-button")) {
      const selected = tab.textContent === category;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-selected", String(selected));
    }
    loadResources();
  });
  return button;
}

for (const category of categories) {
  tabsElement.append(makeTab(category));
}

async function downloadResource(resource) {
  showMessage(`Preparing "${resource.title}"...`);
  try {
    const fileBlob = await getBlob(ref(storage, resource.storagePath));
    const downloadUrl = URL.createObjectURL(fileBlob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = resource.fileName;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    showMessage("");
  } catch (error) {
    showMessage(`Download failed: ${error.message}`, true);
  }
}

async function loadResources() {
  listElement.replaceChildren();
  showMessage(`Loading ${activeCategory.toLowerCase()}...`);

  try {
    // These constraints align with the Firestore rules and limit results to this student's group.
    const resourcesQuery = query(
      collection(db, "resources"),
      where("semester", "==", studentProfile.semester),
      where("department", "==", studentProfile.department),
      where("category", "==", activeCategory)
    );
    const snapshot = await getDocs(resourcesQuery);

    if (snapshot.empty) {
      showMessage("");
      const emptyState = document.createElement("p");
      emptyState.className = "empty-state";
      emptyState.textContent = `No ${activeCategory.toLowerCase()} are available for your group yet.`;
      listElement.append(emptyState);
      return;
    }

    showMessage("");
    for (const resourceSnapshot of snapshot.docs) {
      const resource = resourceSnapshot.data();
      const card = document.createElement("article");
      card.className = "resource-card";
      const details = document.createElement("div");
      const title = document.createElement("h3");
      title.textContent = resource.title;
      const meta = document.createElement("p");
      meta.className = "resource-meta";
      meta.textContent = `${resource.category} · Semester ${resource.semester} · ${resource.department}`;
      const downloadButton = document.createElement("button");
      downloadButton.className = "button";
      downloadButton.type = "button";
      downloadButton.textContent = "Download";
      downloadButton.addEventListener("click", () => downloadResource(resource));
      details.append(title, meta);
      card.append(details, downloadButton);
      listElement.append(card);
    }
  } catch (error) {
    showMessage(`Could not load resources: ${error.message}`, true);
  }
}

signOutButton.addEventListener("click", async () => {
  try {
    await signOut(auth);
    window.location.href = "index.html";
  } catch (error) {
    showMessage(`Sign-out failed: ${error.message}`, true);
  }
});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }

  try {
    const profileSnapshot = await getDoc(doc(db, "users", user.uid));
    if (!profileSnapshot.exists()) {
      showMessage("Your student profile is missing. Contact the portal administrator.", true);
      return;
    }
    studentProfile = profileSnapshot.data();
    if (studentProfile.role !== "student") {
      window.location.href = studentProfile.role === "admin" ? "admin.html" : "index.html";
      return;
    }
    userLabel.textContent = studentProfile.name || studentProfile.fullName || user.email;
    contextElement.textContent = `${studentProfile.department} · Semester ${studentProfile.semester}`;
    await loadResources();
  } catch (error) {
    showMessage(`Could not load your profile: ${error.message}`, true);
  }
});
