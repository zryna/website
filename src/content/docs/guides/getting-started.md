---
title: Getting started
description: Understand what the current Zryna foundation can do and where the project is going.
---

Zryna is being built as a strict, JavaScript-friendly language with three direct output paths:
JavaScript, WebAssembly, and native code. It is not ready for production use yet.

[Write your first program with the 0.2.3 Developer Preview](/guides/projects/).
Export a small project or use two ready-to-run examples with 70 checked cases.
[अपना कोड लिखें और कंप्यूटर पर चलाएँ](/guides/projects/#hindi)।

[Try a calculation in your browser](/guides/motion/). Find a missing number, then
work out the starting velocity that gets a cart to its destination. This runs a
fixed program compiled from Zryna. You can also [follow eight lessons](/tutorial/)
with a versioned starter workspace.

[हिंदी में गणित और गति सीखें](/guides/ganit/) — छह अभ्यास एक बार डाउनलोड करें और इंटरनेट के बिना चलाएँ।

For mixed batches, [get one offline client with all eight calculations](/guides/compute/).
[पूर्णांक का सही उत्तर हिंदी में जाँचें](/guides/compute/#hindi)।

To connect an MCP client, [try eight local tools](/guides/local-tools/).
[गणना के लिए MCP का इस्तेमाल करें](/guides/local-tools/#hindi)।

For installation, runnable examples, expected results, and common errors, follow
[Run your first Zryna programs](/reference/compiler/next/reference/getting-started/).
That compiler-owned walkthrough explains the exact toolchain, M1/M2 profile selection,
fresh output names, and supported target/platform combinations.

Current source checkouts use the embedded native frontend by default for M1–M3 compilation.
Ordinary compilation requires no Node.js or pnpm; JavaScript/WebAssembly execution still needs
its separately selected runtime. Read the [provider migration guide](/reference/compiler/next/reference/native-provider-migration/)
for explicit bootstrap/compare modes, source-candidate installation and troubleshooting.

## Learn M3

[Your first M3 programs](/reference/compiler/next/reference/m3-getting-started/) is the
compiler-owned beginner path for exact `--profile data-ownership-v1`. Follow setup, complete
sources, build/run, expected scalar output and safe create-only reruns. Try aggregates, String/Vec,
ownership, lexical borrows and Shared/Weak, with rejected programs and executable corrections.

The [public M3 profile](/reference/compiler/next/reference/m3-public-profile/) documents supported
hosts, scalar-only public observations, typed traps, resource limits and rejected capabilities.
The [conformance evidence](/reference/compiler/next/reference/m3-conformance/) binds the authorities.
Zryna remains experimental and not production-ready.

## Choosing a project profile

If you installed the compiler, select the profile recorded in the package. For example,
a control-flow project needs `--profile control-flow-v1` alongside `--project-root`.
In a compiler checkout, omit `--profile` when you pass `--project-root`.
See [installed build and run](/reference/compiler/next/reference/cli/#installed-build-and-run) for the runtime options in each installation format.

## Earlier profiles remain available

Omitting `--profile` preserves M1. Exact `--profile control-flow-v1` selects M2 scalar control flow
and relative modules. Independent manifests and fixed-oracle regression gates remain unchanged.
Use [Run your first Zryna programs](/reference/compiler/next/reference/getting-started/) for M1/M2.

M3 does not add a public aggregate ABI, browser bindings, WASI, Components, Windows/macOS native
execution, tracing collector, FFI or threads. This is not a general zero-runtime or GC-free guarantee
for future profiles. Read the [authenticated status](/reference/compiler-status/) for provenance.

## Bounded M4 components and capabilities

Start with the [command walkthrough](/reference/compiler/next/reference/wasi-command-getting-started/).
Choose your checkout or a fresh, content-verified installation and follow the steps for your host.
The [three small programs](/reference/compiler/next/examples/wasi-command/) let you check one
boundary at a time.

1. Run `pure.zry` without a grant file. Expect `ok(())`.
2. Run `error.zry`. Expect the declared result `err(())`.
3. For `lookup.zry`, supply the private request for the single literal key `MODE`.
   Setting a variable in your shell does not grant access.

For a checkout-only exercise, try the [finite status service](/reference/compiler/next/examples/wasi-server-status/)
and the [denied and granted clock example](/reference/compiler/next/examples/wasi-server-clock/).
Approving a loopback listener leaves clock access denied until you approve the separate guest request.
The [browser exercise](/reference/compiler/next/reference/browser-component-v1/) uses a pinned Chrome
fixture and accepts no guest imports.

Check your mode and host in the [M4 support matrix](/reference/compiler/next/reference/m4-support/).
Existing beta archives do not qualify for the installed command exercise. Installed browser,
component and server modes remain unavailable.
