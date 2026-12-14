// ─────────────────────────────────────────────────────────────
//  STEP 1: Paste your Firebase web app config here.
//  (Firebase console → Project settings → General → Your apps → Config)
//  Until you do, the site runs in DEMO MODE with made-up sample data.
// ─────────────────────────────────────────────────────────────
export const firebaseConfig = {
  apiKey: "PASTE_YOUR_API_KEY",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:0000000000000000"
};

// STEP 2: The email of the admin account you create in Firebase Authentication.
// The admin page only asks for the password; this email fills in automatically.
// It must match the email in firestore.rules.
export const ADMIN_EMAIL = "you@example.com";

// The big goal.
export const GOAL = 1000000;
