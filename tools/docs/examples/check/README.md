# Run a Zryna example locally · अपने कंप्यूटर पर सवाल जाँचें

Find the question at https://zryna.com/guides/examples/. Use a clean copy of this
folder. The two projects, package locks, 20 source files and 70 fixed inputs are
included. Bring your own verified Zryna 0.2.3 Developer Preview and a separate
Node.js installation. Use Node.js 22.22.1 or 24.20.x on x86-64 Linux or Windows.

## Before running

1. Check the origin of the download and compare the ZIP's SHA-256 with the
   [guide](https://zryna.com/guides/examples/#check-one-or-all). Extract into a new
   directory outside the compiler. The guide is an unsigned teaching resource.
2. [Verify the release](https://zryna.com/guides/projects/#get-ready) separately.
   Use the complete, unchanged distribution for this host, including `metadata`,
   `bin` and the bundled runtime. On Linux, preserve file permissions from the
   archive. Keep the download and installation under your control during use.
3. Review `check.mjs`. In this directory, check files against `SHA256SUMS`. Use
   `sha256sum -c SHA256SUMS` in Bash. In PowerShell, use `Get-FileHash` to compare
   individual files. Run `node check.mjs --check` to check the fixed cases, source,
   package files and manifest hashes. It prints `"ran":false` and runs no compiler.

## Run and read the result

Give the full local path to the installation folder containing `bin`. Replace the
sample path with yours. In Bash, solve **2 + x = 4** and check the solution.

```sh
node check.mjs 01 "/opt/zryna-0.2.3-x86_64-unknown-linux-gnu"
node check.mjs 02 "/opt/zryna-0.2.3-x86_64-unknown-linux-gnu"
```

In PowerShell, check two parts of the velocity example on JavaScript, or run
all 70 cases on WebAssembly. A full run starts a compiler for each case and
can take several minutes. The report appears at the end.

```powershell
node check.mjs 46 "C:\Zryna\zryna-0.2.3-x86_64-pc-windows-msvc" javascript
node check.mjs 47 "C:\Zryna\zryna-0.2.3-x86_64-pc-windows-msvc" javascript
node check.mjs all "C:\Zryna\zryna-0.2.3-x86_64-pc-windows-msvc" webassembly
```

- Both hosts accept `1` to `70` (also `०१` to `७०`) or `all`, followed by the folder
  and optionally `webassembly` (default) or `javascript`. Run `node check.mjs --help` for usage.
- For a completed run, require exit code 0, `ok` and `ran` both true, the selected
  `target` and the expected `checked` count. The single JSON report uses
  `zryna.example-check.v1`. Each result includes the example name, export,
  arguments, actual return type and value, and SHA-256 of the manifest and output.
- In `results[0].actual`, example 01 returns `{"type":"i32","value":2}`.
  Example 02 calls `sumMatches(2, 2, 4)` and returns `{"type":"bool","value":true}`.
  A correct result can also be false. Try example 03.
- The script checks the distribution against known 0.2.3 files, copies the
  verified projects into a new temporary directory and checks the selected
  locks in frozen mode. It uses argument arrays and the selected installation.
  It accepts no pasted commands, URLs or custom source. No install or download
  is needed during a run.
- Each output name matches the first run in the practice guide. `manifest-pins.json`
  holds the SHA-256 of each complete run manifest, covering input graph, export,
  arguments, return value and output hash. The script compares those manifests
  and reads the emitted files. These checks cover only the listed cases.

## If a check fails

Look for exit code 1 and `ok` false. Read `stage` and, if present, `example`.
For `arguments` see `--help`. For `examples` or `distribution`, verify your downloads
and extract fresh copies. Use a short local path with space for temporary files.
For `workspace`, `package`, `run` or `result`, check the same example manually in
the [practice guide](https://zryna.com/guides/practice/). A command has a
90-second limit. Please keep the original checks and hashes intact.

Successful runs remove their own files. An incomplete run can leave a directory
under your system's temporary directory. The report gives its name as
`temporaryFolder` when available. For `cleanup`, inspect it before doing anything
else. The script stops when it finds an unexpected file. It never scans for
older runs to remove.

## हिंदी में

1. [डाउनलोड की जाँच](https://zryna.com/guides/examples/#check-one-or-all) करें।
   ZIP एक नए फ़ोल्डर में खोलें। [कंपाइलर की जाँच](https://zryna.com/guides/projects/#get-ready)
   अलग से करें। इसके लिए Zryna 0.2.3 और अलग से Node.js चाहिए।
2. `Zryna-Check` में `check.mjs` पढ़ें। फ़ाइलों के हैश `SHA256SUMS` से मिलाएँ।
   `node check.mjs --check` चलाने पर `"ran":false` का मतलब है कि अभी सिर्फ़
   सवालों और उनकी फ़ाइलों की जाँच हुई है।
3. ऊपर के कमांड में अपने कंपाइलर के फ़ोल्डर का पूरा पता दें। इसी के अंदर
   `bin` होता है। `०१` में `2 + x = 4` का हल `i32` वाला `2` है। `०२` उसे
   जाँचता है और `bool` वाला `true` देता है। `०३` में गलत मान जाँचने पर
   सही जवाब `false` है।
4. `४६` में अंश 5 और `४७` में हर 4 है। दोनों को मिलाने पर शुरुआती वेग **5/4
   सेमी प्रति सेकंड** है। `all` देने पर 70 सवाल चलेंगे। अंत में एक JSON रिपोर्ट मिलेगी।
5. कमांड का एग्ज़िट कोड 0, `ok` और `ran` दोनों `true` होने पर `checked` और
   `results` देखें। गड़बड़ी पर `stage` और सवाल का नंबर देखें। सफलता पर
   अस्थायी फ़ाइलें अपने आप हट जाती हैं। अधूरा काम बचा है तो `temporaryFolder`
   में दिया नाम देखें। अपनी पुरानी फ़ाइलें बदले बिना नई कॉपी में फिर जाँचें।
