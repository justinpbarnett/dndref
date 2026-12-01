# AGENTS.md

## Pull request descriptions

Every number, count, timing, status, or test result in a PR body must come from a run on that PR's final head commit. Cite its source: a CI run or job link, the exact command whose output produced it, or a file path. Remove anything that cannot be sourced, or mark it `unverified`.

After any new push, regenerate those numbers from the new head. Do not carry forward numbers from an earlier commit or from a local run of an earlier commit.

Do not quote a timing unless it comes from the cited CI job.

A PR must be provable from the PR page alone:

- For a UI-visible change, commit screenshots or videos under `docs/pr-proof/` and embed them with commit-pinned `blob/<sha>/...?raw=true` URLs.
- Link the CI run for the head commit.
- A bug fix includes a repro.
- Include a `Not proven` list.
- Keep this line in every PR body: `Justin requested changes: pending`
