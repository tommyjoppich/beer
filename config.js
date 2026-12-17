// ─────────────────────────────────────────────────────────────
//  STEP 1: Paste your Firebase web app config here.
//  (Firebase console → Project settings → General → Your apps → Config)
//  Until you do, the site runs in DEMO MODE with made-up sample data.
// ─────────────────────────────────────────────────────────────
export const firebaseConfig = {
  apiKey: "AIzaSyDEr-HT2qvS1GygiqXfyUgF0KO_86mlw-g",
  authDomain: "million-beers-5aff2.firebaseapp.com",
  projectId: "million-beers-5aff2",
  storageBucket: "million-beers-5aff2.firebasestorage.app",
  messagingSenderId: "10806849786",
  appId: "1:10806849786:web:500f269b60fe4368eb5943"
};

// STEP 2: The email of the admin account you create in Firebase Authentication.
// The admin page only asks for the password; this email fills in automatically.
// It must match the email in firestore.rules.
export const ADMIN_EMAIL = "tommyjoppich@gamil.com";

// The big goal.
export const GOAL = 1000000;
