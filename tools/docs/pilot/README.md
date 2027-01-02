# Zryna setup pilot

[हिंदी में पढ़ें](README-hi.md)

## Volunteer on Linux or Windows

Reply to the [pilot invitation on GitHub](https://github.com/zryna/zryna/issues/424#issuecomment-8114147304) with just **Linux x86-64** or **Windows x86-64**. This is a public sign-up. The reference hosts are Ubuntu 24.04 x64 and Windows Server 2022 x64. Existing Windows desktops and WSL can provide supplemental observations.

Participation is optional. This is an exercise with an internal review candidate. This kit contains only instructions, two blank forms and their checksums. Wait for a reviewed handoff before downloading, extracting or installing the setup. Before installing, ask your reviewer how to return the report privately.

## Check and run the setup

1. Open the [local worksheet](https://zryna.com/guides/pilot/) or save a copy of the [Linux receipt](linux-receipt.md) or [Windows receipt](windows-receipt.md). Use one receipt per host and build, even when filenames match.
2. Use the archive and independently supplied values from your reviewer. Ask for the exact target, outer setup commit and tree, unopened archive SHA-256, and extracted `setup.json` SHA-256. Check the unopened archive before extraction. In a new directory, verify the extracted manifest digest before comparing the target, commit, tree, and review status. If any value is missing or different, stop before the next step, record the first blocked field, and contact the reviewer. [Verification instructions](https://github.com/zryna/zryna/blob/5290f45bb111b8de90d98f80f575b1f881a9e67d/docs/PORTABLE_SETUP.md#verify-before-running-anything)
3. On the approved test host, install as an ordinary user. Use a separate project folder and fresh editor profile. Run the [fixed CLI commands](https://github.com/zryna/zryna/blob/5290f45bb111b8de90d98f80f575b1f881a9e67d/docs/BETA_PILOT_KIT.md#fixed-candidate-exercise). Choose the Linux or Windows PowerShell example. Set the first path to the directory containing `setup.json`. Keep the quotes around paths with spaces. Expect `zryna 0.2.3` and `i32 42` on JavaScript and WebAssembly. If the installation fails or the version differs, stop and mark the remaining setup checks `not run`. Record the outputs you actually see.
4. Follow the [editor exercise](https://github.com/zryna/zryna/blob/5290f45bb111b8de90d98f80f575b1f881a9e67d/docs/PORTABLE_SETUP.md#editor-exercise). In the formatted `add` function, replace `x + y` with `x + missing`. Check the diagnostic and undo the edit. For `control-flow.zry`, use **Zryna: Select Editor Profile** and choose **M2 control flow**. Format the file twice, then save it before choosing **Zryna: Run Saved File**. The second format makes no edit and does not save the first one. Record scalar and M2 runs, formatting and diagnostic recovery, then M3 formatting and diagnostics as a separate row. M3 Run is unavailable in this setup. Use the [checkout comparison](https://github.com/zryna/zryna/blob/5290f45bb111b8de90d98f80f575b1f881a9e67d/docs/BETA_PILOT_KIT.md#repository-local-cli-comparison) only if you already have a separate prepared checkout or the reviewer arranges one. Mark unavailable rows `not run`.
5. Follow the [relocation, rollback and removal instructions](https://github.com/zryna/zryna/blob/5290f45bb111b8de90d98f80f575b1f881a9e67d/docs/PORTABLE_SETUP.md#relocation-rollback-and-removal) if included in your handoff. Keep your project and unrelated files. Record which steps you observed.

## Run the saved examples

Choose a Run profile each time you run a saved file. Start **Zryna: Run Saved File** and select
the listed profile in the first menu, **Zryna: Select Run profile**. Then choose the export and
target and enter each argument when prompted. Use these choices if the setup README omits the
Run profile.

| File               | Run profile       | Export       | Target        | Arguments    | Expected result |
| ------------------ | ----------------- | ------------ | ------------- | ------------ | --------------- |
| `main.zry`         | `i32-v1`          | `add`        | `javascript`  | `13`, `-4`   | `i32 9`         |
| `main.zry`         | `i32-v1`          | `double`     | `webassembly` | `13`         | `i32 26`        |
| `control-flow.zry` | `control-flow-v1` | `accumulate` | `javascript`  | `true`, `5`  | `i32 10`        |
| `control-flow.zry` | `control-flow-v1` | `accumulate` | `webassembly` | `false`, `3` | `i32 -6`        |

## Return the report privately

Keep the original on your device. Remove private details from a copy and send it only to your reviewer through the agreed private channel. Never attach it to a public reply. If you have no private channel, keep the report until the reviewer confirms one. Include elapsed time only if measured, with the method.

Keep names, credentials, private paths, raw logs, environment dumps, and project source out of shared reports. Get consent before sharing anyone’s source. Report suspected vulnerabilities through the [private security channel](https://github.com/zryna/zryna/security/advisories/new).
