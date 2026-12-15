---
title: Roadmap
description: The ordered path from Zryna's compiler proof to a usable three-target language.
---

Zryna is experimental. The compiler can run the same checked program on JavaScript,
core WebAssembly and supported Linux x86-64 native hosts. [Try a worked example](/guides/motion/)
or [start the tutorial](/tutorial/).

## Release path

| Milestones | Status                         | What that means                                                                  |
| ---------- | ------------------------------ | -------------------------------------------------------------------------------- |
| M0–M6      | Closed for their defined scope | Compiler foundations, three targets, ownership, components, packages and tooling |
| M7         | Open                           | Performance and final stability evidence remain outstanding                      |
| M8         | Closed                         | The source preview is published                                                  |
| M9         | Open                           | Downloadable preview archives exist. The beta pilot is still required            |
| M10        | Planned                        | Contract freeze, release candidate, independent audit and stable launch          |

[GitHub milestones](https://github.com/zryna/zryna/milestones?state=closed) track
completion of each defined scope. A closed milestone does not imply support for every
platform, package or language feature.

This page is a non-normative public planning summary. The compiler repository's
[authenticated roadmap](/reference/compiler/next/status/roadmap/) is authoritative.

## 0. Foundation

- Establish the compiler workspace, repository rules, diagnostics, and architecture gates.
- Independently test the syntax adapter, verified `i32` IR, JavaScript emitter and native MIR boundary.
- Establish the public website, documentation boundary, reproducible docs-bundle contract, CI, and
  production container.

## 1. First three-target executable slice

Completed for the deliberately narrow M1 `I32V1` profile:

- restricted source now crosses Zryna semantics and verified IR into direct ECMAScript, core
  WebAssembly, and Linux x86-64 native outputs;
- build/run bundles are atomic and deterministic, and the same normal and overflow cases are
  compared across all three targets;
- target, ABI, toolchain, portability, and deliberately unsupported boundaries are recorded in the
  [authenticated M1 evidence](/reference/compiler/next/status/m1-conformance/).

## 2. Scalar control flow and modules

Completed as the explicit M2 `control-flow-v1` profile:

- typed scalar bindings, assignment, direct nonrecursive calls, `if`, and `while` lower through one
  verified semantic pipeline;
- compiler-owned explicit relative modules form one authenticated graph and deterministic atomic
  manifest-v2 bundle;
- JavaScript, core WebAssembly, and Linux x86-64 native execution match one fixed oracle on the
  required Linux/Windows M2 gate;
- the TypeScript integration remains behind a replaceable frontend-provider boundary, and omitting
  `--profile` preserves M1.

## 3. Ownership and runtime

Public compiler activation is available through exact `--profile data-ownership-v1` and manifest
v3. The [public surface](/reference/compiler/next/reference/m3-public-profile/),
[conformance](/reference/compiler/next/reference/m3-conformance/), and
[beginner guide](/reference/compiler/next/reference/m3-getting-started/) describe observed behavior.

Final milestone closure requires the merged-commit bundle, exact website import, hosted checks,
deployment, live provenance and independent review. Its final state is recorded in
[Issue #90](https://github.com/zryna/zryna/issues/90). Public activation does not add tracing GC,
WASI/Components, a public owned ABI, FFI, threads or broader native platforms.

## 4. Bounded M4 components and capabilities

Read the [fixed M4 support matrix](/reference/compiler/next/reference/m4-support/) and
[conformance boundary](/reference/compiler/next/reference/m4-conformance/) before selecting a mode.
The static matrix defines twelve rows and records `not-evaluated`; it does not itself
authenticate execution, installation, signed release, deployment or milestone closure.

- [Browser scalar component](/reference/compiler/next/reference/browser-component-v1/): checkout build, pinned Chrome
  fixture, no guest imports; synchronous deadlines are post-hoc.
- [Command walkthrough](/reference/compiler/next/reference/wasi-command-getting-started/): checkout or a fresh
  content-verified installation, pure/error results and one caller-private literal environment key.
- [Finite status service](/reference/compiler/next/reference/wasi-server-status-v1/) and
  [separately approved clock/status](/reference/compiler/next/reference/wasi-server-clock-status-v1/): checkout-only
  loopback listeners; listener approval never grants guest clock permission.

Use the [command sources](/reference/compiler/next/examples/wasi-command/),
[status example](/reference/compiler/next/examples/wasi-server-status/) and
[denied/granted clock example](/reference/compiler/next/examples/wasi-server-clock/).
Installed components/browser/server, existing immutable beta H1, other browsers/platforms,
general WASI authority, signed release authentication and production admission remain excluded.
M0–M3 keep their existing profiles, bounds and manifests. The publication gate and milestone closure
remain recorded in [Issue #402](https://github.com/zryna/zryna/issues/402).

## 5. Packages and reproducible releases

[Source resolution](https://github.com/zryna/zryna/issues/403),
[deterministic builds](https://github.com/zryna/zryna/issues/404) and
[release provenance](https://github.com/zryna/zryna/issues/406) have separate verification
requirements. The [standalone project guide](https://github.com/zryna/zryna/blob/main/docs/STANDALONE_PROJECTS.md)
explains the source checkout workflow. A package lock alone does not grant host access.

## 6. Developer tooling

The [tooling matrix](/reference/compiler/next/reference/m6-tooling/) covers diagnostics,
formatting, editor integration and restricted playground behavior. The
[reviewed-source record](https://github.com/zryna/zryna/issues/410) applies to a specific
compiler and tooling combination. The separate portable setup has its own requirements.

## 7. Independent frontend and stabilization

[Native parsing](https://github.com/zryna/zryna/issues/414) is the default for current
source checkouts. The [provider guide](/reference/compiler/next/reference/native-provider-migration/)
explains when the TypeScript 6 compatibility reader is used. The separate
[bounded generics profile](https://github.com/zryna/zryna/issues/416) is available from
source. [Native interop work](https://github.com/zryna/zryna/issues/417) does not enable
general foreign calls from the public CLI.

[Stabilization remains open](https://github.com/zryna/zryna/issues/418).
The existing measurement rounds did not meet the host and variation rules. The next
step is to qualify comparable Linux and Windows measurement hosts, establish the
baseline and check it against fresh, independently collected runs. Compatibility,
security and reproducibility evidence must identify the same candidate.

## 8. Source preview

[Version 0.1.0](https://github.com/zryna/zryna/releases/tag/v0.1.0) is the source-only
Developer Preview. Use its [versioned reference](/reference/compiler/0.1.0/) when
reproducing that release.

## 9. Downloadable preview and beta pilot

[Version 0.2.3](https://github.com/zryna/zryna/releases/tag/v0.2.3) provides experimental
Linux and Windows downloads. [Installation and upgrade checks](https://github.com/zryna/zryna/issues/423)
are complete for those archives. The [external pilot](https://github.com/zryna/zryna/issues/424)
still needs representative workflows, blocker review and publication of the exact
tested artifacts. The [pilot kit](https://github.com/zryna/zryna/blob/main/docs/BETA_PILOT_KIT.md)
explains how to record results without sending personal files or credentials.
If a reviewer supplied your setup archive, use the [local pilot worksheet](/guides/pilot/)
to compare the two digests and record each result separately.

## 10. Stable 1.0

After stabilization and the pilot, the remaining steps are ordered.

1. [Freeze the supported contracts](https://github.com/zryna/zryna/issues/425) and document migrations.
2. [Evaluate the release candidate](https://github.com/zryna/zryna/issues/426) on clean hosts.
3. [Audit the exact candidate](https://github.com/zryna/zryna/issues/427), including recovery and rollback.
4. [Publish 1.0](https://github.com/zryna/zryna/issues/428) and verify the support and download channels.

There is no promised 1.0 date. The [compiler issue tracker](https://github.com/zryna/zryna/issues)
records the remaining evidence and release decisions.
