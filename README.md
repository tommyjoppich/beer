# 🍺 The Million Beer Challenge

A live scoreboard for our group's quest to drink 1,000,000 beers. It has a public scoreboard and a password-protected admin page for logging beers.

- **Scoreboard:** `https://YOUR-USERNAME.github.io/REPO-NAME/`
- **Admin:** the same address with `#admin` on the end. The footer also has an Admin link.

Until you finish setup, the site runs in **demo mode** with made-up sample data, so you can preview it right away.

---

## Setup (about 10 minutes, free)

GitHub Pages only hosts files. It can't store data or check passwords. **Firebase** (Google's free database) handles that part.

### 1. Create a Firebase project
1. Go to https://console.firebase.google.com and click **Create a project**. Name it anything. You can skip Google Analytics.
2. On the project home page, click the **web icon `</>`** to add a web app. Name it anything and don't tick Hosting.
3. Firebase shows you a `firebaseConfig = { ... }` block. Copy those values into **`config.js`**.

### 2. Turn on the database
1. In the left menu, open **Build → Firestore Database → Create database**.
2. Pick a location near you and start in **production mode**.
3. Open the **Rules** tab, paste in everything from **`firestore.rules`**, change `you@example.com` to your email, and click **Publish**.

### 3. Create your admin login
1. In the left menu, open **Build → Authentication → Get started**.
2. Under **Sign-in method**, enable **Email/Password**.
3. Under **Users**, click **Add user**. Enter your email and the admin password you want.
4. In **`config.js`**, set `ADMIN_EMAIL` to that same email.
5. Under **Settings → Authorized domains**, click **Add domain** and add `YOUR-USERNAME.github.io`.

> Use the same email in all three places: `config.js`, `firestore.rules`, and the Firebase user. The admin page only asks for the password.

### 4. Put it on GitHub Pages
1. Create a new **public** repo on GitHub and upload every file in this folder (Add file → Upload files).
2. In the repo, go to **Settings → Pages**. Under "Build and deployment," choose **Deploy from a branch**, pick **main** and **/ (root)**, then **Save**.
3. After a minute or two, your site is live at `https://YOUR-USERNAME.github.io/REPO-NAME/`.

---

## How it works
- **Logging:** On the admin page, pick or type the Drinker, Time, Beer type and Vessel, then tap **Log it**. Use the **+ / −** buttons to log several at once. New names are added to the pick lists automatically.
- **MVD:** The Most Valuable Drinker is whoever drinks the most beers in a Monday–Sunday week. The award is given once the week ends, and ties share it. The current week's leader shows at the top of the leaderboard.
- **Times:** Times are stored exactly as entered, so everyone sees the same hours.
- **Fixing mistakes:** Delete the entry under "Recent entries" and log it again.

## Is the password safe to put on a public GitHub repo?
Yes. The password is **not** in the code. Firebase checks it. The `apiKey` in `config.js` is meant to be public, and the database rules are what stop anyone except your admin account from making changes.

## Files
| File | What it is |
|---|---|
| `index.html` | Page structure |
| `style.css` | All styling, including the phone layout |
| `app.js` | Stats, MVD logic, admin actions, and the Firebase connection |
| `config.js` | **Your Firebase settings and admin email: edit this** |
| `firestore.rules` | Database security rules to paste into Firebase |
