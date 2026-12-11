# Smells Phishy: notes for Claude

## Run the sample test after changing the checks

After any change that could move an email's score, run:

```
node tools/test-samples.mjs
```

and show the user the result table. This covers changes to:

- the scoring rules in `index.html`: adding or removing a check, changing a penalty, the verdict thresholds
- the lists the checks use (wording patterns, brands, link shorteners, free hosts, cloud buckets, domain endings)
- how emails are read: the MIME parser, attachment inspection, the Outlook `.msg` conversion

It isn't needed for styling, layout, the logo, the email preview's appearance, or README edits.

If a score changed on purpose, explain why to the user, then save the new baseline with
`node tools/test-samples.mjs --update` and commit `tools/expected-scores.json` with the change.
If a score changed by accident, fix the code instead.

## Other project notes

- `samples/` holds real emails, ignored by git. Never commit `.eml` or `.msg` files, and never open links or attachments from them.
- The user is learning git: explain each git step in plain language.
