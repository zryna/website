# Linux pilot receipt

Share this report privately with your reviewer after removing private details. Never attach it to a public reply. Use a separate receipt per host and exact candidate. See [English](README.md) or [हिंदी](README-hi.md). Leave names, credentials, private paths, raw logs, environment dumps, and project source out of the receipt.

## Host and exact setup

| Field                                                                      | Observation                |
| -------------------------------------------------------------------------- | -------------------------- |
| Date (UTC)                                                                 |                            |
| Host class                                                                 |                            |
| OS release, CPU architecture, and clean or existing image                  |                            |
| Expected target                                                            | `x86_64-unknown-linux-gnu` |
| Observed target                                                            |                            |
| Archive filename                                                           |                            |
| Outer setup commit, expected / observed                                    |                            |
| Outer setup tree, expected / observed                                      |                            |
| Archive SHA-256, independently supplied / calculated                       |                            |
| Extracted `setup.json` SHA-256, independently supplied / calculated        |                            |
| Handoff status or first missing or mismatched field                        |                            |
| Bundled compiler source and reported compiler, server, and editor versions |                            |
| Editor version and fresh isolated profile used                             |                            |

Reference host is Ubuntu 24.04 x64. Record WSL as supplemental evidence.

Use `pass`, `fail`, `blocked`, or `not run` in each status cell. If identity fails, stop at the first mismatch and mark installation `blocked`. If installation is blocked or fails, leave later setup checks `not run`. Record any checkout comparison separately. Record a stable diagnostic code and exit status when available. Add elapsed time and the method only if measured.

## Installed setup

| Check                                                      | Expected                                                                                                                                                 | Status | Actual result, code or exit, timing / method |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------- |
| Archive and manifest                                       | Both digests and outer identity match exactly. Manifest records `review-candidate` and `productionAdmission: forbidden`.                                 |        |                                              |
| User-local installation and version                        | Admission without elevated privileges. `zryna 0.2.3`.                                                                                                    |        |                                              |
| Scaffold `hello`                                           | New project created outside setup.                                                                                                                       |        |                                              |
| CLI M1 JavaScript `main()`                                 | `javascript: i32 42`                                                                                                                                     |        |                                              |
| CLI M1 WebAssembly `main()`                                | `webassembly: i32 42`                                                                                                                                    |        |                                              |
| Scalar editor JavaScript `add(13, -4)`                     | `javascript: i32 9`                                                                                                                                      |        |                                              |
| Scalar editor WebAssembly `double(13)`                     | `webassembly: i32 26`                                                                                                                                    |        |                                              |
| M2 editor JavaScript `accumulate(true, 5)`                 | `javascript: i32 10`                                                                                                                                     |        |                                              |
| M2 editor WebAssembly `accumulate(false, 3)`               | `webassembly: i32 -6`                                                                                                                                    |        |                                              |
| Scalar and M2 editor format, save, and diagnostic recovery | Second format makes no edit. The invalid scalar edit reports a diagnostic and formatting leaves it intact. Undo clears the error. Run uses saved source. |        |                                              |
| M3 editor formatting and diagnostics                       | Saved `math.zry` import resolves. Second format makes no edit. Record any diagnostics.                                                                   |        |                                              |

## Separate checkout comparison

Checkout revision and toolchain, if used:

| Check                             | Expected              | Status | Actual result, code or exit, timing / method |
| --------------------------------- | --------------------- | ------ | -------------------------------------------- |
| M1 JavaScript `add(20, 22)`       | `i32 42`, manifest v1 |        |                                              |
| M2 WebAssembly `choose(true, 21)` | `i32 42`, manifest v2 |        |                                              |
| M3 JavaScript `score(2, 3)`       | `i32 65`, manifest v3 |        |                                              |
| M3 WebAssembly `score(2, 3)`      | `i32 65`, manifest v3 |        |                                              |

Optional Linux native observation, if approved and the documented GNU toolchain is available. Record the example and profile, toolchain version, expected and actual scalar, status, and exit code:

## Recovery and follow-up

Record only the candidate recovery steps performed on this host. Leave formal release recovery to the release record.

| Check or finding                                                        | Status or sanitized observation |
| ----------------------------------------------------------------------- | ------------------------------- |
| Relocation and repeat verification                                      |                                 |
| Reopen previous installation and profile                                |                                 |
| Candidate-only removal and preservation of projects and unrelated files |                                 |
| Installation or compatibility issue                                     |                                 |
| Diagnostic code and source location only                                |                                 |
| Performance measurement and method                                      |                                 |
| Security observation, without sensitive details                         |                                 |
| Known limit, tracked issue or reviewer reference                        |                                 |
| Retest candidate digest and outcome                                     |                                 |
