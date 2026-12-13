# College Portal

A desktop-focused HTML/CSS/JavaScript student portal using Firebase passwordless email-link authentication, Cloud Firestore, and Cloud Storage.

## Files

- `index.html` — JDT Polytechnic student login and sign up
- `dashboard.html` — category tabs and group-filtered resource downloads
- `admin.html` — admin resource upload form
- `styles/login.css`, `styles/dashboard.css`, `styles/admin.css` — page-specific styling
- `js/login.js`, `js/dashboard.js`, `js/admin.js` — page-specific Firebase, auth, dashboard, and upload logic
- `firestore.rules`, `storage.rules` — server-enforced user and resource access

## Firebase setup

1. Create a Firebase project and register a Web App.
2. In **Authentication → Sign-in method**, enable **Email/Password** and turn on **Email link (passwordless sign-in)**.
3. Create a Cloud Firestore database and enable Cloud Storage.
4. Confirm the same Web App configuration is used in `js/login.js`, `js/dashboard.js`, and `js/admin.js`. The configuration is repeated intentionally so each page has no local shared CSS or JavaScript dependency.
5. Publish `firestore.rules` and `storage.rules` in the Firebase Console, or deploy them with the Firebase CLI. The rules require a verified email on the Firebase Authentication session.
6. Add your local development hostname (for example `localhost`) and production hostname to **Authentication → Settings → Authorized domains**. Email links return to the page's current origin and path.
7. Serve this folder through a local HTTP server; opening the HTML files directly with `file://` does not support the ES module imports used here.

The dashboard downloads files through the authenticated Storage SDK so Storage rules continue to apply. Configure your Storage bucket's CORS policy to allow your development and production web origins if browser downloads are blocked by CORS.

The Firebase web configuration is intended to be present in client code. Protect data with the included rules, not by hiding the web config.

## Student login and sign up

Sign up collects full name, department, sex, semester (S1-S6), registration number, and email. Firebase sends a passwordless sign-in link to verify control of that email address; no password, SMS, or reCAPTCHA is used. The email link must be opened in the same browser session when possible. If it opens elsewhere, enter the receiving email address on the completion screen.

After email-link sign-in verifies the email, the page checks `registrationClaims/{REGISTRATION_NUMBER}`. If it is free, the student profile and a unique registration claim are saved in one Firestore batch. Firestore rules permit exact claim reads by verified users but deny listing the claims collection. The create-only claim plus atomic batch prevents duplicate registration numbers, including concurrent sign-ups.

Login first verifies email ownership through a passwordless sign-in link, then checks registration number, department, and semester against that user's Firestore profile before opening the dashboard. Semester buttons offer S1 through S6. Department option values in `index.html` must match the codes used in Firestore; change the options and corresponding Firestore rules for the college's actual departments.

Email verification proves control of an email address, not enrollment at the college. Self-sign-up still allows someone to claim an unused registration number. If enrollment must be confirmed, validate details against an authoritative college roster or require administrator approval before granting student access.

## Make an administrator

Sign in once with the intended admin email through the email-link flow so Firebase Authentication creates the verified identity. In **Authentication → Users**, copy its UID; in Firestore create `users/{UID}` with `role: "admin"` and a `name` if desired. The email link must have been completed before the admin account can access portal pages. Admin status is checked by both page logic and Firebase rules.

## Resource access and filtering

Resource documents in `resources` contain a category, department, semester, and Storage object path. The student dashboard queries Firestore with exact semester, department, and category constraints. Firestore rules enforce the student's department/semester, while Storage rules independently restrict file downloads to the same group. Admins can read and write resources and upload files to `uploads/{semester}/{department}/{fileName}`.

Uploads accept PDF, JPG/JPEG, and PNG files up to 20 MB. The admin page verifies file type and size before upload; Storage rules enforce these limits again.

## Push the project to GitHub

1. Install Git if `git --version` is not recognized. Configure your commit identity once:

   ```powershell
   git config --global user.name "Your Name"
   git config --global user.email "you@example.com"
   ```

2. Create a new, empty repository on GitHub. Do not initialize it with a README, license, or `.gitignore`.
3. In PowerShell, move into this project folder and initialize the local repository:

   ```powershell
   cd "C:\Users\admin\OneDrive\Desktop\COLLGE PROJET\college-portal"
   git init
   git branch -M main
   git status --short
   ```

4. Check the status output for private keys or other secrets before staging. The Firebase web-app configuration is intended for client-side use; never add service-account keys or private credentials.
5. Stage and commit the project files:

   ```powershell
   git add .
   git commit -m "Initial college portal"
   ```

6. Connect the GitHub repository and push the `main` branch. Replace the placeholders with your GitHub username and repository name:

   ```powershell
   git remote add origin https://github.com/<GITHUB-USERNAME>/<REPOSITORY-NAME>.git
   git push -u origin main
   ```

   If `origin` already exists, update it with `git remote set-url origin https://github.com/<GITHUB-USERNAME>/<REPOSITORY-NAME>.git` before pushing.
