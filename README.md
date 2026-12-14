# Zryna website

This repository contains the public website and documentation renderer for
[Zryna](https://github.com/zryna/zryna), a strict, JavaScript-friendly language being designed
for direct JavaScript, WebAssembly, and native targets.

The compiler repository owns language semantics, specifications, and generated reference data.
This repository owns presentation, navigation, deployment, and the public documentation
experience. It must not redefine compiler-owned behavior.

## Requirements

- Node.js 24.20.x
- pnpm 11.24.0
- Docker, for production-image verification

## Local development

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Run every local quality gate with:

```sh
pnpm verify
```

The architecture checker fails closed when the exact root/source layout, required entry shape,
symlink policy, UTF-8 policy, or deterministic scan budget violates
[`zryna.website.json`](./zryna.website.json). The v1 profile does not claim AST-level MDX import or
browser-runtime enforcement; component roots stay forbidden until that complete owner engine is
implemented and tested.

## Offline math examples

The [Hindi guide](src/content/docs/guides/ganit.mdx) links to a self-contained browser
lesson and the same command-line examples as the two English guides. The reviewed inputs
live under `tools/docs/math` and `public/labs`. To reproduce the archive with the pinned
Node version, run `node tools/docs/math/pack.mjs`. It writes only the versioned ZIP in
`public/labs/ganit`. Compare the printed SHA-256 with the guide and run `pnpm verify`.
When updating the contents after publication, use a new versioned filename and update
the guide links, expected digest, published-content check and tests together. Check the
extracted `learn.html` offline before publishing.

The [two-reading lesson](src/content/docs/guides/readings.mdx) has its own
versioned ZIP. Run `node tools/docs/readings/pack.mjs` to pack the shared controls,
verified module, two Zryna sources and example client. Check its digest and
`SHA256SUMS`, then open `Zryna-Readings/learn.html` offline. Compare
`node solve.mjs < requests.jsonl` with `expected.jsonl` before publishing.

The [input guide](src/content/docs/guides/compute.mdx) combines all eight operations.
Use `node tools/docs/compute/pack.mjs` to assemble its separate download.
Verify the printed digest against the guide and published-content check. Extract
the ZIP, run `sha256sum -c SHA256SUMS` and compare the 32 command results
with `expected.jsonl`. Check `Zryna-Compute/learn.html` without a network.

The [local tools guide](src/content/docs/guides/local-tools.mdx) reuses those programs
in an offline MCP stdio example. Run `node tools/docs/local-tools/pack.mjs` and check
the new digest against both the guide and the content check. Run
`node --test tests/docs/local-tools.test.mjs` and `pnpm verify`. Keep the two ZIPs
separate. No service needs to run on the site.

The [simultaneous equations lesson](src/content/docs/guides/systems.mdx) uses a
separate Zryna module and the existing fraction source. Follow the guide to check
all five outputs. For the module build use `build` with `--profile control-flow-v1`,
`--target webassembly` and a fresh `--name`. Verify the bytes in the guide and solver.
Use `node tools/docs/systems/pack.mjs` to regenerate the separate ZIP. Match its digest
against the guide and the published-content check, then run `pnpm verify`.

The [installed projects guide](src/content/docs/guides/projects.mdx) uses
[0.2.3](https://github.com/zryna/zryna/releases/tag/v0.2.3) separately from
the 0.2.1 course. Keep each source within 1,024 UTF-8 bytes. In a clean copy
of `public/tutorial/projects` use the verified 0.2.3 executable to run
`zryna package resolve math-lab --source-root . --mode frozen` and repeat for
`measure-lab`. Keep generated output outside this repository. Follow the
[exercise list](tools/docs/projects/README.md) on both portable targets
and Linux native. After editing any source, review its package inventory,
regenerate that project's lock with `--mode update` in the separate copy
and repeat the frozen check before copying the reviewed files back.

Build the source ZIP with `node tools/docs/projects/pack.mjs`. Match the
digest with the guide and the published-content checker. Run
`node --test tests/docs/projects.test.mjs` and `pnpm verify`. Keep student
code out of build inputs. The text editor writes a two-file ZIP locally.

The [exercise book](src/content/docs/guides/practice.mdx) reuses the 70 rows and 20
modules from both installed projects. Rebuild it with
`node tools/docs/practice/pack.mjs` after formatting. This writes the browser
module `public/labs/practice/book.js` and a reproducible offline ZIP. Update the ZIP
digest in the guide and published-content check, then run
`node --test tests/docs/practice.test.mjs` and `pnpm verify`. Check the installed
responses in a new working directory. Keep output and student input out of the site.

The [example finder](src/content/docs/guides/examples.mdx) reads the same modules
and questions. When the practice archive changes, review its digest in
`public/labs/examples/catalog.js` and the guide references. Run
`node tools/docs/examples/export.mjs` after formatting. It writes `public/llms.txt`,
the JSON index and eight topic files under `public/labs/examples/0.2.3/`.
Run `node --test tests/docs/examples.test.mjs` and `pnpm verify`. Check that
each command still matches a run from the complete project with its lock.

For the [local exercise checker](tools/docs/examples/check/README.md), use
`node tools/docs/examples/check/pack.mjs` after formatting, then update the
download digest in the example guide. Run `node --test tests/docs/check-examples.test.mjs`
and `pnpm verify`. To review `manifest-pins.json`, run each case from the original
projects on both supported hosts with the verified preview. Use the book's first
attempt name on each of the JavaScript and WebAssembly targets. Compare the
typed response, sources, invocation, results and emitted file against that run's
`zryna-manifest-v2.json`. Hash the original manifest bytes. Both hosts must agree
for each of the 140 entries. Review any difference before changing a digest.

## Production image

```sh
docker build --tag zryna-website:local .
docker run --rm --publish 127.0.0.1:8080:80 zryna-website:local
```

The container serves static files with nginx. Its health endpoint is `GET /healthz` on internal
port `80`.

Use these Dokploy application settings:

- Provider repository: `zryna/website`, branch `main`.
- Build type: `Dockerfile`.
- Repository build path: `/`.
- Dockerfile path: `Dockerfile`.
- Docker build context: `.`.
- Domain: `zryna.com`, path `/`, container port `80`.
- Do not publish an Advanced host port; Dokploy/Traefik owns public routing.
- Point the domain's DNS record to the Dokploy server before enabling HTTPS/Let's Encrypt.

Each push to `main` may redeploy only after the repository's required GitHub checks pass.

### Deploy and verify a guide

1. Run `pnpm verify` before pushing a complete change. Open one focused pull request and
   check the Windows verification and the Linux production image smoke test.
2. Merge the verified revision. In Dokploy, confirm that the on-push deployment for
   `zryna/website` shows the merged commit on `main`. Avoid starting a second build
   for the same revision while one is queued or running.
3. Use a clean checkout at the deployed commit for the following checks. Write any saved
   report outside the checkout. The content checker records the identity of its own
   checkout. Confirm the deployment identity separately in Dokploy.

```sh
git rev-parse HEAD
curl -fsS https://zryna.com/healthz
node tools/docs/check-published-content.mjs --origin https://zryna.com
```

Expect `ok` and a JSON report with `"result":"passed"`. The checker also compares the
lab sources, browser scripts, offline examples and compiled modules with their exact local bytes. Open
`/guides/motion/` in a fresh browser tab. Check that the missing addend is 2,
the cart starts at 2 cm/s and **Between steps** reports no exact hit.
At `/guides/equations/`, confirm the two roots are 2 and 3. **Cart ride** should
show 1 and 3 seconds. Copy the request and compare the result with the offline example.
At `/guides/readings/` the initial velocity is 5/4 cm/s and the acceleration is
1/2 cm/s². The prediction at 3 s is 6 cm. Switch to Hindi and confirm that the
measurements persist. Check conflicting and insufficient readings separately.
At `/guides/compute/` choose **A false match** and check that −1 fails. Replace
it with 2147483647 and use the request button. Expect `matches: true`.
Switch to Hindi, edit a field and confirm that the new answer replaces the old one.

At `/guides/local-tools/` verify the ZIP digest. In the extracted folder run
`node serve.mjs < requests.jsonl > received.jsonl` and `cmp expected.jsonl received.jsonl`
in Bash. In `demo.jsonl` check for two guesses and a position of 6 cm.

At `/guides/systems/` verify the prices 20 and 10. Select **A moving cart** for
5/4 and 1/2. Check a repeated line and conflicting totals in both languages. In
the extracted ZIP, open `learn.html` offline and compare all 20 command responses.

At `/guides/projects/` use **Download my project**. Check the two commands
from a new directory with the installed 0.2.3 preview. Confirm a returned
`i32` value of 2. Change the operator to addition, download again and use
a fresh directory. Expect 6. Compare the separate two-project ZIP with
the printed digest. Open its `write.html` without a network connection.

At `/guides/practice/` try exercise 01, first with the returned integer and then with
a string in its place. In Hindi, check २ and the same JSON offline. Confirm changing
the target clears the previous response. Check the archive, both locks and the
printed name for a repeated run on each system.

At `/guides/examples/#hindi`, search for ४६ and save the JSON. Check that
`velocityNumerator` returns 5 and the linked denominator returns 4. Open the
copied link in a fresh tab. Disable scripts and confirm all eight topic files
remain available. Follow `/llms.txt` to the index. Run the guide's local reader
against the published index and addition file. Expect `missingAddend i32 2`
and `sumMatches true`.

At `/guides/examples/#check-one-or-all`, verify the ZIP digest and extract it
into a new directory. Run `node check.mjs --check` in `Zryna-Check` and check
that `ran` is false. Try 01 with the installed preview and confirm `i32` and 2.
Run `all` for each target and expect 70 results. Repeat on the other host.

For the equation guide run `node tools/docs/balance/pack.mjs` before verification
if an input to the offline archive changes. Check the new ZIP digest in the guide
and the published content check. At `/guides/balance/#hindi` try `२ + ? = ४`,
a quadratic with two roots and a reversed interval. Move x by one and verify
the two displayed values. Extract the ZIP into a new folder and try the same
question offline with `learn.html` and `node balance.mjs "2 + ? = 4"`.

If deployment fails, keep the last working revision serving traffic. Inspect the build
and health logs for the failed commit. If a bad revision is live, restore the last
verified image when available, then revert the responsible change through a reviewed
pull request and repeat the checks above. Never put panel credentials in the repository.

## Architecture

Read [`architecture/ARCHITECTURE.md`](./architecture/ARCHITECTURE.md) before changing the
repository layout. Contribution and security policies are in
[`CONTRIBUTING.md`](./CONTRIBUTING.md) and [`SECURITY.md`](./SECURITY.md).

## License

Licensed under the Apache License, Version 2.0. See [`LICENSE`](./LICENSE).
