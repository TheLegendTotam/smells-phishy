# Smells Phishy

**Is this email legit?** A phishing checker for your inbox.

A browser-based tool that checks whether an email is likely legitimate or phishing. Drop in a saved email (`.eml` or Outlook `.msg`) and it returns a **legitimacy score from 0 to 100%** on a red-to-green bar, plus a checklist explaining every result.

**Privacy by design:** all analysis runs locally in your browser. No email content is uploaded or sent anywhere. No cookies, analytics or tracking, and fonts are self-hosted, so opening the page doesn't contact Google or any other third party.

## Why I built it

Working IT support at a managed service provider, I regularly get asked "is this email legit?" Spam filters catch most junk, but the ones that get through are the ones people ask about. This tool turns that judgment into a repeatable checklist that a non-technical person can read.

## What it checks

| Area | Checks |
|---|---|
| **Sender authentication** | SPF, DKIM and DMARC results from the `Authentication-Results` header, and whether a passing SPF or DKIM result is actually for the From address's domain (alignment); Microsoft 365 composite auth; spam-filter verdicts |
| **Sender identity** | Display-name brand impersonation (e.g. "Microsoft 365" from a random domain), lookalike/typosquat domains (`rnicrosoft`, `paypa1`), punycode domains, made-up domain endings (checked against the IANA list), a display name that is your own username, mail addressed to someone else (you got a hidden copy), Reply-To redirection to free webmail, company departments (billing, payroll, HR, help desk) sending from personal webmail, fake "RE:" threads |
| **Links** | Link text that shows one address but goes to another, raw IP links, URL shorteners, free hosting often used for phishing, web pages stored in cloud storage buckets, sites with made-up domain endings, direct file downloads, unencrypted HTTP. Unwraps Microsoft Safe Links and Google redirects |
| **Attachments** | Risky file types, double extensions (`invoice.pdf.html`), files whose contents don't match their name (file signature check), Office macros, password-protected archives, HTML attachments with sign-in forms, PDFs with JavaScript. Shows the SHA-256 hash with a VirusTotal lookup link (hash only, never the file) |
| **Wording** | Urgency, credential requests, bank-detail changes, gift cards, generic greetings, CEO-fraud style "quick favor" asks, "storage full" and "payment failed" scares |
| **How it was built** | Made-up encodings and other deliberately broken structure that spam uses to slip past filters |

### Email preview

The report shows the email roughly as a mail app would, so you can see what the sender wanted you to see. It's built to be safe to open a scam with:

- The email is cleaned first (scripts, embedded frames, forms and event handlers removed), then shown in a sandboxed frame with scripts, forms and pop-ups switched off.
- Links are disabled. Hovering over one shows where it really goes, defanged.
- Images carried inside the email are shown. Images loaded from the internet are replaced by a placeholder and tracking pixels are dropped, so the sender can't tell the email was opened.

### Scoring

The score starts at 100 and each finding subtracts points weighted by severity:

- **75–100%**: seems legit, no red flags found
- **45–74%**: suspicious, verify before acting
- **0–44%**: likely phishing or malicious

If the original headers are missing (for example a normal forward, or an Outlook item saved from Sent Items), the score is capped because the sender can't be verified.

## How to use it

1. Save the suspicious email:
   - **Gmail:** open the email, ⋮ menu, *Download message*
   - **Outlook on the web / new Outlook:** open the email, ⋯ menu, *Save as* or *Download*
   - **Classic Outlook:** drag the email to your desktop to save a `.msg`
2. Drop the file onto the page (or paste the raw source).
3. Read the score and checklist.

Tip: don't double-click a saved suspicious `.eml`. That opens it in your mail app just like the original.

## How it works

- Plain HTML, CSS and JavaScript in a single `index.html`. No build step, no server.
- A custom MIME parser decodes headers, multipart bodies, base64 and quoted-printable content.
- Attachments are inspected as raw bytes (file signatures, ZIP directory entries, PDF keywords) and never opened or executed.
- Outlook `.msg` files are read with the open-source [msgreader](https://github.com/HiraokaHyperTools/msgreader) library (pinned version), then converted to standard `.eml` format so the same checks apply. Includes a small decompressor for Outlook's compressed-RTF bodies. The library is downloaded from jsDelivr only when you open a `.msg` file; the email itself never leaves the browser.
- A Content-Security-Policy limits the page to its own files plus that one library, and blocks it from sending data anywhere. It's a safety net in case a malicious email ever slipped something past the HTML escaping.
- Fonts ([Inter](https://github.com/rsms/inter) and [Space Grotesk](https://github.com/floriankarsten/space-grotesk), via [Fontsource](https://fontsource.org)) are self-hosted in `fonts/` under the SIL Open Font License; license files are included alongside them.

## Testing

### Regression test: score every sample in one command

Put saved emails (`.eml` or `.msg`) in a `samples/` folder; it's ignored by git, so real emails never get published. Then run:

```
node tools/test-samples.mjs
```

It scores the four built-in demos and every file in `samples/` with the real site code, in a hidden Chrome or Edge window, and compares each score with `tools/expected-scores.json`. It reports `same`, `score changed`, `VERDICT CHANGED` or `new` for each email, and exits with an error if anything changed.

- **After changing the checks:** run it to make sure a fix for one scam didn't quietly change other results.
- **When a change is intended, or after adding new samples:** run `node tools/test-samples.mjs --update` to save the current scores as the new expected results.

It needs Node.js and Chrome or Edge (set `CHROME=<path>` if neither is found), plus an internet connection for `.msg` files.

### What has been tested

- **Built-in samples:** the page includes four sample emails (phishing, suspicious, invoice scam, clean) that exercise every check, including SPF/DKIM/DMARC.
- **Outlook `.msg`:** tested with sample files from the msgreader project's [test folder](https://github.com/HiraokaHyperTools/msgreader/tree/master/test) (`Simple.msg`, `htmlLink.msg`, `attachmentFiles.msg`, `Attach sample eml received.msg`, `msgInMsg.msg`). All opened and were analyzed without errors, including attachments and an email nested inside an email. These samples have no authentication results, so they all score at the 72% cap. A real `.msg` received from the internet hasn't been tested yet.
- Sample `.eml` and `.msg` files are kept out of the repository by `.gitignore`.

## Limitations

- It's a rules-based heuristic, not a guarantee. A well-crafted scam that passes authentication can still score fairly high, so "suspicious" always means *verify with the sender through a known phone number or channel*.
- No live reputation lookups yet (domain age, URL reputation) and no attachment sandboxing.

## Roadmap

- [ ] Small backend (serverless function) for VirusTotal hash/URL lookups and domain-age checks
- [ ] Sandbox API integration for attachments
- [ ] Exportable report for sending results back to the person who asked

## Built with

Designed and built with the help of [Claude](https://claude.ai) (Anthropic) as a learning project.
