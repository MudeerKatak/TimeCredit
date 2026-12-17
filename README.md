# TimeCredit prototype

**Pay early today. Get extra time when you need it.**

TimeCredit lets Malaysian SMEs (starting with food manufacturing, wholesale and food supply businesses in Selangor) earn **Time Credits** by paying suppliers early. They then spend those credits to get extra time on a *different* participating supplier's invoice.

This is a clickable **front-end-only demo**. It has no backend: every business, invoice and payment is fictional demo data stored only in the visitor's browser. FPX, bank transfers and accounting sync are simulated.

> Time Credits are limited-purpose rewards funded by participating suppliers. TimeCredit is not approved by Bank Negara Malaysia under section 11 of the Financial Services Act 2013 and does not lend money.

---

## Try the demo

1. Open the site and click **Try the demo**.
2. Choose **Sarah's Bakehouse (demo) · SME** or **Susu Segar Dairy (demo) · Supplier**.
3. You can switch between the two accounts any time from the account menu in the top right.
4. To start fresh, click **Reset demo data** at the bottom of any page.

Things to try:

- **Use credits.** As Sarah's Bakehouse (demo), use credits on Susu Segar Dairy (demo)'s RM5,000 invoice. It's approved instantly: 50,000 TC used, RM5 fee, and the supplier gets 45,000 TC.
- **Cash check.** As Sarah's Bakehouse (demo), pay Susu Segar Dairy (demo) early and you'll see a red warning. Paying Telur Ladang Eggs (demo) early shows an amber one instead.
- **Scan.** Scan the sample invoice, and optionally have Tesseract.js read it for real. Scanning it a second time is blocked as a duplicate.
- **Supplier side.** As Susu Segar Dairy (demo), approve the pending request, cash out credits and sign Dapur Nenek Catering (demo)'s agreement.
- **Plans.** Upgrade to Premium or Business Pro to unlock Analytics.
- **Rule check.** Open `tests.html` to see every formula checked against the report's example.

## Business rules (in `assets/js/rules.js`)

```
1,000 credits = RM1
Credits earned      = amount paid early (RM) × days paid early
Supplier receives   = amount paid − (credits earned ÷ 1,000)
Credits needed      = invoice amount (RM) × extension days
TimeCredit fee      = 8% of (credits needed ÷ 1,000), minimum RM5
Supplier gets       = credits needed − fee (as credits; can keep or cash out)
```

### Using credits for extra time

- **Never with the supplier that funded them.**
- **Approved instantly** if it's within the 12-month agreement's limits and under the supplier's total cap.
- **Sent to the supplier for manual approval** if it's beyond the agreement's limits, or over the cap.
- **Blocked** if there's no active agreement, there aren't enough usable credits, or the credits are worth RM5 or less.

### Other rules

- **Cash-outs:** SMEs can't cash out. Suppliers can, and cashed-out credits are cancelled.
- **Cash check:** it finds the lowest day-by-day balance before the invoice's original due date. Red means below RM0; amber means below the safety buffer. It only advises and never blocks.

### Plans

| Plan | Price | Adds |
| --- | --- | --- |
| Free | RM0 | Earn and spend credits, history, tracking, cash check |
| Premium | RM59/month | Forecast, reminders, reports, CSV download |
| Business Pro | RM119/month | Supplier comparison, late-payment test, team access, AutoCount/SQL Account sync, priority support |

There's no commission on early payments.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `pricing.html`, `about.html`, `help.html`, `terms.html`, `privacy.html` | Public website. Help includes the complaints form. |
| `register.html`, `login.html` | Dummy sign-up and log-in. Passwords are never saved. |
| `app/dashboard.html` | SME dashboard: Time Credits, Cash balance, Payables and Forecast tabs |
| `app/scan.html` | OCR scan, review and checks |
| `app/invoice.html`, `app/pay-early.html`, `app/fpx.html`, `app/extend.html` | Invoice actions |
| `app/supplier-account.html`, `app/marketplace.html`, `app/supplier-profile.html` | Suppliers, as the SME sees them |
| `app/agreement.html`, `app/agreements.html` | 12-month agreements, signed by both sides |
| `app/analytics.html`, `app/transactions.html`, `app/profile.html` | Plan-gated analytics, history and settings |
| `app/supplier-dashboard.html`, `app/sme-profile.html` | Supplier side |
| `assets/js/` | Shared code: `rules.js` (formulas), `store.js` (demo data and actions), `cashcheck.js`, `ui.js`, `ocr.js`, `charts.js`, `util.js` |
| `tests.html` | Self-test of the formulas |

---

## How to publish on GitHub Pages (with GitHub Desktop)

You only do steps 1–4 once. After that, every change is just **Commit** and then **Push** (step 5).

### 1. Commit the files

A commit is a saved snapshot of your files.

1. Open **GitHub Desktop**. The **Current repository** (top left) should say **FOR KATAK**.
2. The **Changes** tab on the left lists every new or changed file.
3. In the **Summary** box at the bottom left, type `Add TimeCredit prototype`.
4. Click **Commit to main**.

### 2. Publish the repository to GitHub

This uploads the files to your GitHub account.

1. Click **Publish repository** (top bar).
2. Set **Name** to `TimeCredit`.
3. **Untick "Keep this code private".** Free GitHub Pages only works for public repositories.
4. Click **Publish repository** and wait until it finishes.

### 3. Turn on GitHub Pages

1. In GitHub Desktop, choose **Repository → View on GitHub**. This opens your repository in the browser.
2. Click **Settings** (top of the repository page), then **Pages** in the left menu.
3. Under **Build and deployment** → **Source**, choose **Deploy from a branch**.
4. Under **Branch**, choose **main** and **/ (root)**, then click **Save**.

### 4. Open your site

Wait 1–2 minutes and refresh the Pages settings page. It will show:

**Your site is live at `https://<your-username>.github.io/TimeCredit/`**

Click it to open the site. Share this link with your group or lecturer.

### 5. Updating the site later

1. Edit the files.
2. In GitHub Desktop, type a summary (e.g. `Update pricing text`) and click **Commit to main**.
3. Click **Push origin** (top bar).
4. The live site updates in about a minute. If you don't see the change, press **Ctrl + F5** to refresh without the old copy.

### If something goes wrong

- **The page shows 404.** Wait a few minutes after turning on Pages. Then check that Settings → Pages uses **main** and **/ (root)**, and that `index.html` is in the top folder of the repository, not inside a subfolder.
- **The site shows old demo data.** Click **Reset demo data** in the footer. Demo data lives in each visitor's own browser.
- **OCR doesn't work.** Real OCR downloads Tesseract.js from the internet the first time, so check your connection. The **Try a sample invoice** button always works.
