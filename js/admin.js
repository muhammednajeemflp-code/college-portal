import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { addDoc, collection, doc, getDoc, getFirestore, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { deleteObject, getStorage, ref, uploadBytes } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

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

const uploadForm = document.querySelector("#upload-form");
const messageElement = document.querySelector("#admin-message");
const uploadButton = document.querySelector("#upload-button");
const userLabel = document.querySelector("#user-label");
const signOutButton = document.querySelector("#sign-out");
let currentUser;
let isAdmin = false;
const maxFileSize = 20 * 1024 * 1024;
const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);
const allowedCategories = new Set(["Notes", "Assignments", "Model Questions", "Answer Keys", "Architecture Work"]);

function showMessage(message, isError = false) {
  messageElement.textContent = message;
  messageElement.classList.toggle("is-error", isError);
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
    if (!profileSnapshot.exists() || profileSnapshot.data().role !== "admin") {
      window.location.href = profileSnapshot.exists() ? "dashboard.html" : "index.html";
      return;
    }
    currentUser = user;
    isAdmin = true;
    userLabel.textContent = profileSnapshot.data().name || user.email;
  } catch (error) {
    showMessage(`Could not verify admin access: ${error.message}`, true);
  }
});

uploadForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!isAdmin || !currentUser) {
    showMessage("Admin access has not been verified. Please sign in again.", true);
    return;
  }

  const formData = new FormData(uploadForm);
  const file = formData.get("file");
  const title = String(formData.get("title")).trim();
  const category = String(formData.get("category"));
  const department = String(formData.get("department")).trim().toUpperCase();
  const semester = Number(formData.get("semester"));

  if (!(file instanceof File) || file.size === 0) {
    showMessage("Choose a file to upload.", true);
    return;
  }
  if (!allowedTypes.has(file.type)) {
    showMessage("Only PDF, JPG, and PNG files are allowed.", true);
    return;
  }
  if (file.size > maxFileSize) {
    showMessage("The file is larger than the 20 MB limit.", true);
    return;
  }
  if (!allowedCategories.has(category)) {
    showMessage("Choose one of the listed resource categories.", true);
    return;
  }
  if (!/^[A-Z0-9_-]{2,20}$/.test(department) || !Number.isInteger(semester) || semester < 1 || semester > 8) {
    showMessage("Enter a valid department code and semester.", true);
    return;
  }

  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `uploads/${semester}/${department}/${crypto.randomUUID()}_${safeFileName}`;
  const storageRef = ref(storage, storagePath);
  uploadButton.disabled = true;
  showMessage("Uploading file...");
  let uploaded = false;

  try {
    await uploadBytes(storageRef, file, { contentType: file.type });
    uploaded = true;
    await addDoc(collection(db, "resources"), {
      title,
      category,
      department,
      semester,
      fileName: safeFileName,
      fileType: file.type,
      storagePath,
      uploadedBy: currentUser.uid,
      createdAt: serverTimestamp()
    });
    uploadForm.reset();
    showMessage("Resource uploaded successfully.");
  } catch (error) {
    if (uploaded) {
      try {
        await deleteObject(storageRef);
      } catch (cleanupError) {
        showMessage(`Upload failed (${error.message}); temporary file cleanup also failed (${cleanupError.message}).`, true);
        uploadButton.disabled = false;
        return;
      }
    }
    showMessage(`Upload failed: ${error.message}`, true);
  } finally {
    uploadButton.disabled = false;
  }
});
