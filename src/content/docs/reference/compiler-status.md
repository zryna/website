---
title: Compiler status
description: The authenticated current compiler status imported from the compiler repository.
---

The website pins and validates the compiler-owned `next` bundle from commit
[`9301004a415021837172b8eb40789a0576759e0d`](https://github.com/zryna/zryna/commit/9301004a415021837172b8eb40789a0576759e0d).
Its manifest, source commit/ref, document inventory, sizes, and hashes are checked before the site
builds. The reviewed manifest SHA-256 is
`8957eff1194ab9454a64255b610b327323923229d6427669df965524e854dc78`.

The official [documentation publication receipts](/reference/documentation-bundles/) authenticate
this import. The [M6 acceptance record](/reference/documentation-bundles/#historical-m6-import)
covers the earlier `71fd69d9` revision. Later revisions need matching runtime evidence.

Current source checkouts use the embedded native frontend by default for M1–M3 compilation.
Ordinary compilation requires no Node.js or pnpm; JavaScript/WebAssembly execution still needs
its separately selected runtime. Read the [provider migration guide](/reference/compiler/next/reference/native-provider-migration/)
for explicit bootstrap/compare modes, source-candidate installation and troubleshooting.

For an [installed project](/reference/compiler/next/reference/cli/#installed-build-and-run), omitting `--profile` selects `i32-v1`.
The selected profile must match `compatibility.profile` in the package. Native v2 needs
`--node` with Node.js 22.22.1 to run JavaScript or WebAssembly. Legacy v1 supplies its
own runtime and rejects that option.

Exact public `--profile data-ownership-v1` selects the implemented M3 profile and manifest v3.
Read the [public surface](/reference/compiler/next/reference/m3-public-profile/) and
[M3 conformance](/reference/compiler/next/reference/m3-conformance/) for compiler-owned supported
and rejected boundaries. The website presents authenticated bytes without defining new semantics.

Start with [Your first M3 programs](/reference/compiler/next/reference/m3-getting-started/): setup,
complete sources, build/run, expected scalar output and safe create-only reruns. Aggregates,
String/Vec, explicit move/clone, lexical borrows, live/expired Weak upgrades, rejected programs and
executable corrections are included.

The [current status](/reference/compiler/next/status/current/) preserves default M1 and the
implemented M2 explicit profile. The [M1/M2 walkthrough](/reference/compiler/next/reference/getting-started/)
and [M2 conformance](/reference/compiler/next/reference/m2-conformance/) remain available.

M3 keeps owned values internal and public observations scalar. JavaScript and core WebAssembly
are verified on Linux x86-64 and Windows x64; native execution requires Linux x86-64 and the
specified GNU toolchain. Typed traps and deterministic cleanup use the compiler's fixed oracles.
Existing output bundles are never overwritten. Windows native execution, public owned/aggregate
ABI, escaping borrows, tracing GC, FFI, threads, WASI and Components remain unsupported within the M3 profile.

[Manifest v3](/reference/compiler/next/reference/m3-candidate-driver/) binds the source graph,
layout/runtime identities, artifact hashes and typed results. Historical component checkpoints
do not independently expand public support.

## v0.1.0 Developer Preview

The [source-only v0.1.0 Developer Preview](https://github.com/zryna/zryna/releases/tag/v0.1.0)
freezes compiler commit
[`f4d28002a014cd2e717eba4e59764bd925bef8c1`](https://github.com/zryna/zryna/commit/f4d28002a014cd2e717eba4e59764bd925bef8c1)
and documentation manifest SHA-256
`838a30b84c68989775ee82bd9d36dcbd53838f29745527efefaac29d3f4d6daa`.
Read the immutable [0.1.0 compiler reference](/reference/compiler/0.1.0/).

The reviewed source archives are
[`zryna-0.1.0.tar.gz`](https://github.com/zryna/zryna/releases/download/v0.1.0/zryna-0.1.0.tar.gz)
(`389700329d3a3b78b6c0aa182df747c0fb4f8ce2e01b1733e1be5439d0380a1f`, 2,459,048 bytes)
and
[`zryna-0.1.0.zip`](https://github.com/zryna/zryna/releases/download/v0.1.0/zryna-0.1.0.zip)
(`6654afacb1495b35cb36257d8cfe1387f54ae8f3b813b6fe802e4a035d55270f`, 3,331,980 bytes).
They contain complete source, not standalone binaries or installers.

Zryna remains experimental and not production-ready. Final milestone closure is recorded in
[Issue #90](https://github.com/zryna/zryna/issues/90) after deployment and live provenance checks.

## Bounded M4 components and capabilities

The [support matrix](/reference/compiler/next/reference/m4-support/) lists six modes on Linux
x86-64 and Windows x64. Check the baseline for your row. The eight command and server rows
identify Wasmtime 48.0.12 as the consumer. The static value `not-evaluated` describes the
matrix itself. See the [publication records](/reference/documentation-bundles/) for the tests
run on this revision.

- Default components are build-only. The [browser fixture](/reference/compiler/next/reference/browser-component-v1/)
  uses pinned Chrome without guest imports. Synchronous calls cannot be preempted.
- The [command profile](/reference/compiler/next/reference/wasi-command-getting-started/) runs
  from a checkout or a fresh, content-verified installation. Existing beta archives are excluded.
- The [status service](/reference/compiler/next/reference/wasi-server-status-v1/) and
  [clock variant](/reference/compiler/next/reference/wasi-server-clock-status-v1/) require a checkout.
  Both use finite loopback listeners. Guest clock access requires a separate approval.

Installed component, browser and server modes remain unavailable. The
[conformance boundary](/reference/compiler/next/reference/m4-conformance/) keeps content
verification separate from signed releases and production approval.
