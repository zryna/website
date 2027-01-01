---
title: Documentation bundles
description: How compiler-owned reference documentation reaches the Zryna website without duplication.
---

The compiler repository owns normative language and compiler documentation. The website owns its
presentation. An authenticated, deterministic, resource-bounded bundle is the active contract
between them.

## Producer flow

The compiler exposes commands equivalent to:

```sh
pnpm docs:check
pnpm docs:export --channel next --source-commit <commit> --source-ref refs/heads/main --output .zryna/out/docs/next
```

The dedicated compiler documentation workflow exports the exact final-main bundle only after
independently authenticating the complete foundation/M4 CI run and all six retained M4 evidence
artifacts.

### Current compiler reference

Compiler revision [`9301004a415021837172b8eb40789a0576759e0d`](https://github.com/zryna/zryna/commit/9301004a415021837172b8eb40789a0576759e0d)
supplies all 61 documents in `next`. The import keeps all 61 routes.
Only the [CLI reference](/reference/compiler/next/reference/cli/#installed-build-and-run) changed. It explains how project profile
selection and runtime options differ between a checkout and an installation.
The immutable preview and tutorial keep their own versions.

[Full compiler verification](https://github.com/zryna/zryna/actions/runs/53160572032/attempts/1)
passed all 45 jobs, including six M4 jobs.
[Documentation export](https://github.com/zryna/zryna/actions/runs/53170760539/attempts/1)
authenticated that run and the six original archives before publishing the bundle.
Both runs used attempt 1. All 63 files match the independently checked source export.

| Record                              | Identifier or SHA-256                                              |
| ----------------------------------- | ------------------------------------------------------------------ |
| Compiler tree                       | `874442f14143b49fe28575698872582a0a89eea6`                         |
| Manifest                            | `8957eff1194ab9454a64255b610b327323923229d6427669df965524e854dc78` |
| Gate archive `18413493594`          | `81b2b196d094db09fd13e4a82f343f369f4a6ce30ca9d48ea7f86eb11c97ed56` |
| Documentation archive `18414820440` | `30c431b79628b6a5bae217258b48499e0fa5e3ea003a9b255eb664106527d0e0` |
| M4 registry                         | `5196c694a114e88abfd4785a9643d0f8028b5ac039cb50ff66e95de4f6d7148b` |
| Canonical support JSON              | `529ac5dc0881ef5d48a07d06d18c96cb7553c36fef5714b9e8cc7ee8f31f2e0d` |

The records identify the documentation for this source revision. Signed compiler releases and
installed runtime support have separate verification requirements.

### Previous native frontend import

The authenticated 61-document import selects compiler commit `01c81f4087982b2f1c99c85f9a7c0360dbeb0e28`,
tree `d5544b2df1fd19fd23bb65887a5f3cbec1b033d7`, and manifest SHA-256
`f1c4e2a1baaef84ecfe472a7d9b830ad49d5b1eb535e99fca6143a0e636abf30`.
[Documentation run 39851700097](https://github.com/zryna/zryna/actions/runs/39851700097)
(attempt 1) authenticated exact-main CI run
[39737726701](https://github.com/zryna/zryna/actions/runs/39737726701) (attempt 1),
all 42 jobs, and all six retained M4 lanes before export.
The gate artifact is `12456919210`, with whole archive SHA-256
`45aa06812dc012d6929cb1c822e3fdbce5e1a4751c7dc93b606047c5007bb2f7`.
The documentation artifact is `12456649918`, with whole archive SHA-256
`f790b4a9ae1598ba57f28f34017bf038790dc7e092f8206266c1209e2aa86338`.
All 63 raw bundle files match an independent export from the same clean source revision.
The imported M4 matrix pins registry SHA-256
`3074da92e0ff93ee67343184cfb1b8d79c1ad33e1ec31bc2d5efbd6661e05843` and canonical support JSON SHA-256
`0190d822870d0965dd68417da51c777efb29fee66f30eb0b94d0c2c0cf092942`.

The [native provider migration guide](/reference/compiler/next/reference/native-provider-migration/)
documents default native compilation, explicit bootstrap and comparison selectors, source-candidate
installation, and troubleshooting. Ordinary native-provider compilation requires no Node.js or
pnpm; JavaScript/WebAssembly execution and explicit compatibility selectors retain their documented
runtime requirements.

[Native parity run 39737694061](https://github.com/zryna/zryna/actions/runs/39737694061)
(attempt 1) passed on Linux and Windows. Each host executed 114 frozen worker cases,
88 ordinary CLI build roots and four verified-IR tests. Exact provider comparison, diagnostic/span
checks, hostile candidate controls and the retained Rust tests passed with zero unexpected failures.
The complete retained public-parity archives are:

- Linux artifact `12408911131`, SHA-256
  `c1178b2c57836af0e88fbe56f95cff84824979b1ba59003a7bdab78c04a98fc6`.
- Windows artifact `12408684433`, SHA-256
  `f5bbf86c45c83def429782a9886be1317bdf72c6d0786c64441388b273565796`.

[Native installation run 39737694307](https://github.com/zryna/zryna/actions/runs/39737694307)
(attempt 1) built each host's compiler twice with independent dependency
graphs and required identical compiler and package bytes. Each relocated installation passed the
ordinary CLI smoke with an empty PATH and cleared environment. The native package archive digests are:

- Linux `zryna-native-0.2.3-x86_64-unknown-linux-gnu.tar.gz`: `49e41e25dd91d7b9e37c30cafb1726559bf2cfbf547ae9324f39d6b33a44f77e`.
- Windows `zryna-native-0.2.3-x86_64-pc-windows-msvc.zip`: `403506b3550b7d8acf4bf8451f662016c28bea86c649b3ce60b371f389cfb331`.

[Fresh hosted consumer run 39739551458](https://github.com/zryna/zryna/actions/runs/39739551458)
(attempt 1) verified those exact packages on separate Linux and Windows
runners, removed the compiler checkout before invocation, and passed 30
Linux and 32 Windows commands with zero unexpected failures.
The installed payload contains no Node executable or TypeScript bootstrap. These records cover the
unsigned native source candidate; immutable release artifacts retain their separately documented
identities and production admission requirements.

### Historical M6 import

The authenticated 60-document import selects compiler commit `71fd69d99a39c22bdf262d1655a032aa76221f3e`,
tree `351da60bd4037e0f96c286045c8943f41fa99b03`, and manifest SHA-256
`697b7a79e08aa16542e95ca6902c8efa1a030a29ba0730a85795886e44a2e66b`.
[Documentation run 39176839216](https://github.com/zryna/zryna/actions/runs/39176839216)
(attempt 1) authenticated the successful exact-main CI run `39171574840` (attempt 1), all 42
jobs, and all six retained M4 lanes before export. Its gate artifact is `12154244709`, with
archive SHA-256 `bc09480ed767a57bb72ec452ab03716304196198b5e7b7199501c18cb0ebe34f`.
The documentation artifact is `12155045498`, with archive SHA-256
`719a922321514119245ce33e4d395ad02f28341c284999f0bb143feaf0056655`.
All 60 documents in that import matched the authenticated archive.

[Issue #410](https://github.com/zryna/zryna/issues/410) closed M6 for this revision after a
separate review of the [published playground compiler](https://github.com/zryna/zryna/releases/tag/v0.1.0-playground-compiler.3)
and the [final acceptance record](https://github.com/zryna/zryna/releases/download/m6-source-evidence-71fd69d99a39c22bdf262d1655a032aa76221f3e-1/m6-source-evidence.json).
To check the record, compare its SHA-256 with
`5fb4686d2a681bb43096197a682ace01e4ae436d22d0d5c94c203941a8356972`
and its integration commit and tree with the values above.

That review covers only the selected source. It does not approve later revisions, the
standalone toolkit v1 or publication of the portable installer. For the current scope, see the
[M6 support matrix](/reference/compiler/next/reference/m6-tooling/),
[conformance contract](/reference/compiler/next/reference/m6-conformance/) and
[reviewed-source requirements](/reference/compiler/next/reference/m6-reviewed-source-v2/).

The imported M4 matrix pins registry SHA-256
`2f2ed6bb851d1dc665db0abe98ca5dff912bf9b7b4b03b4f7d5b58044b762361`
and canonical support JSON SHA-256
`a78558f1489c62f2d4a96b2befa2e2689a1473d5460bd05a79aca361cddd6517`.

### Previous M4 publication

The previous import was verified by [run 38156672531](https://github.com/zryna/zryna/actions/runs/38156672531)
(attempt 1), compiler commit `418af134f16091affce76ca08fc49eb4b874072f`, compiler tree
`e371a1107aa57b1b152021e98ce749925edbffea`, and manifest SHA-256 `c163aae1b53fb6fb23a3001711a4cf88ab00087f1a61ff3004b0d6e5661e98ac`.
Artifact `11708548986` contains 57 compiler-owned documents.
Its authenticated archive SHA-256 is `7acae747514906859b0d82ed8da13357fa2b5a2b3281dcd2887f2ae3de0386c5`, distinct from the manifest digest.
The fixed registry SHA-256 is `e0eb908ce4b500ad558c25e351109cf5fea52c88bc07424810d1f42b4d9ec9ac`; the complete canonical support JSON
SHA-256 is `d1e805ada07fd50917c7914db334eb3ae437c1a1e5e96e4c2b6031eb46d9da08`. The [M4 support matrix](/reference/compiler/next/reference/m4-support/)
preserves every row, bound, grant and exclusion. The artifact assessment authenticates documentation
only; hosted website checks, deployment/image identity and live observations remain separate gates.

## Bundle contract

Each bundle contains:

- `manifest.json`, using `zryna.docs.bundle.v1`;
- `manifest.sha256`, covering the exact manifest bytes;
- only the UTF-8 Markdown files listed in the manifest.

The manifest records a full compiler commit, Git ref, source version, channel, stable document IDs
and paths, byte counts, and SHA-256 digests. Its canonical JSON serialization contains no generation
timestamp; the executable contract tests that identical input produces identical manifest bytes.

`manifest.sha256` detects accidental corruption but cannot authenticate itself. Ingestion therefore
also requires the expected manifest digest and channel from an authenticated compiler workflow,
signed release, or attestation. A bundle cannot choose its own trusted digest.

The website rejects unknown fields, unsorted or duplicate entries, symlinks, unlisted files,
oversized documents, invalid UTF-8, and checksum mismatches. A local bundle can be checked with:

```sh
node tools/docs/check-bundle.mjs /path/to/bundle \
  --expected-manifest-sha256 <authenticated-sha256> \
  --expected-channel next \
  --expected-source-commit <authenticated-commit> \
  --expected-source-ref refs/heads/main
```

## Publication channels

- `next` must come from `refs/heads/main` and follows reviewed compiler development.
- semantic-version bundle channels must equal `source.version` and come from the matching immutable
  `refs/tags/v<version>` tag.
- `stable` will be a website alias to one already verified semantic-version bundle; it is not a
  mutable bundle channel.

The immutable `v0.1.0` tag supplies the source-only Developer Preview channel. Its reviewed bundle
is pinned at compiler commit `f4d28002a014cd2e717eba4e59764bd925bef8c1` with manifest SHA-256
`838a30b84c68989775ee82bd9d36dcbd53838f29745527efefaac29d3f4d6daa` and is published under
the [0.1.0 reference](/reference/compiler/0.1.0/). The `next` channel remains separately registered
for reviewed compiler development.

The site vendors each reviewed bundle plus a separate trust lock; it never follows moving `main`
or downloads compiler content during a production build. Generated reference pages are checked
byte-for-byte on Linux and Windows.
