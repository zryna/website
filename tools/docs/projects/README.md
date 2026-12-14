# Write and run your first Zryna project

[हिंदी में पढ़ें](#अपने-कंप्यूटर-पर-चलाएँ)

Use the [0.2.3 Developer Preview](https://github.com/zryna/zryna/releases/tag/v0.2.3)
on Linux or Windows x86-64. Follow the
[installation and verification instructions](https://github.com/zryna/zryna/blob/main/docs/BETA_INSTALLATION.md)
before executing the compiler. This ZIP contains two example projects, a local text
editor and reference answers. Get the compiler separately. Use an empty directory
outside the installation and keep the project folder names.

## Run a checked example

Open Bash or PowerShell **inside Zryna-Projects** with your verified installation's
`bin` directory on this session's PATH. Check `zryna --version` first. Expect
`zryna 0.2.3`. Compare the files with `SHA256SUMS` before use. On Linux run
`sha256sum -c SHA256SUMS`. On Windows use `Get-FileHash -Algorithm SHA256`
on a file and compare with its line in the list.

```sh
zryna package resolve math-lab --source-root . --mode frozen
zryna package resolve measure-lab --source-root . --mode frozen
zryna run src/add.zry --project-root math-lab --profile control-flow-v1 --target javascript --name find-two --export missingAddend --arg=i32:2 --arg=i32:4
zryna run src/add.zry --project-root math-lab --profile control-flow-v1 --target webassembly --name check-two --export sumMatches --arg=i32:2 --arg=i32:2 --arg=i32:4
```

The two calls give `javascript: i32 2` and `webassembly: bool true`. The addend
example uses wrapping i32 operations. For an exact solution over the integers
use `linearStatus` before `linearInput` in `src/linear.zry`.

Now try a cart that starts at zero. Its initial velocity is 2 cm/s. Its
acceleration is 2 cm/s². In four seconds it travels 24 cm, or **48 half-centimetres**.

```sh
zryna run src/ride.zry --project-root measure-lab --profile control-flow-v1 --target webassembly --name roll --export halfCentimeters --arg=i32:2 --arg=i32:2 --arg=i32:4
zryna run src/search.zry --project-root measure-lab --profile control-flow-v1 --target javascript --name rewind --export initialVelocity --arg=i32:48 --arg=i32:2 --arg=i32:4 --json
```

The second call recovers the original velocity, 2 cm/s. A name is used only once
per project and command. Change `--name` to keep previous output intact. Installed
commands use their bundled runtime. Omit `--node` and `--root`. Windows uses the
JavaScript and WebAssembly targets. Linux native execution has extra toolchain
requirements in the installation guide.

## Read a test case

Each of the 70 lines in `cases.jsonl` describes a separate calculation. Use
`entry`, `project`, `name` and `export` with the same flags as above. Send each
number in `args` in order using `--arg=i32:`. For example, case 04 uses
`total(2, 1)` from `math-lab/src/prices.zry` and expects 50.

For a programmatic check, use `--json`. Require a successful exit, `ok: true`,
the requested target and `results[0].outcome.kind` equal to `returned`.
Compare the entire `results[0].outcome.value` object with `expected`, including
the type. A failed command has its own diagnostics. A successful computation
may still report an impossible equation.

| Cases | Start here                                 | What to check                                                             |
| ----- | ------------------------------------------ | ------------------------------------------------------------------------- |
| 01–09 | `add.zry`, `prices.zry`                    | Sum, substitution and prices. Counts 0–100 are valid.                     |
| 10–25 | `linear.zry`                               | Status 0 none, 1 one, 2 all, 3 outside i32. Only read the solution for 1. |
| 26–32 | `polynomial.zry`, `roots.zry`              | Count integer solutions in a closed interval.                             |
| 33–44 | `ride.zry`, `search.zry`                   | Position in half-centimetres and an initial velocity in cm/s.             |
| 45–55 | `reading.zry`, `fit.zry`, `prediction.zry` | Read both parts of each fraction when the model is unique.                |
| 56–70 | `constraint.zry`, `system.zry`             | A unique pair has status 1. Read both coordinate fractions.               |

Follow the [integer](https://zryna.com/guides/compute/),
[motion](https://zryna.com/guides/readings/) and
[equation](https://zryna.com/guides/systems/) lessons for ranges, units
and special results. The modules in these projects fit the installed
package limits. Helper exports connect modules and assume checked inputs.

## Write a program

Open `write.html` in a modern browser. No network or account is needed. Edit
the source or leave the example intact. Save `first-sum.zip`, review the code,
extract into a **new** empty folder and open that folder. It should contain
the `first-sum` directory. Run the two commands shown in the editor.

The first command asks the compiler to create the lock. The second compiles
and runs the function `missing` with two signed integer arguments. The browser
only prepares the source and its inventory. Changing an input argument needs
a new output name. Changing a source file needs an updated inventory and lock.
Make another export from the editor and extract it separately.

## अपने कंप्यूटर पर चलाएँ

1. ऊपर दिए निर्देश से Zryna 0.2.3 की जाँच करें। ZIP अलग फ़ोल्डर में खोलें।
   `Zryna-Projects` में Bash या PowerShell खोलें। `zryna --version` से संस्करण मिलाएँ।
2. पहले कोड खंड में दोनों `frozen` कमांड से प्रोजेक्ट जाँचें। फिर अगली दो कमांड चलाएँ।
   `2 + x = 4` का उत्तर 2 आएगा। वापस रखकर जाँचने पर `true` मिलेगा।
3. दूसरे खंड में गाड़ी का स्थान 48 आधे सेंटीमीटर यानी 24 सेमी निकलेगा।
   उसी स्थान से 2 सेमी प्रति सेकंड का शुरुआती वेग वापस मिलेगा।
4. `write.html` खोलकर **हिंदी** चुनें। अपना कोड लिखें और ZIP डाउनलोड करें।
   हर नया प्रोजेक्ट अलग खाली फ़ोल्डर में खोलें। `first-sum` जिस फ़ोल्डर में
   दिखे, वहीं दी गई दोनों कमांड एक-एक करके चलाएँ। पहली कमांड लॉक बनाती है।
   दूसरी आपके अपने compiler से कोड चलाती है।
5. दोबारा चलाते समय `--name` बदलें। मूल पाठ में `total - known` को `total + known`
   करने पर उत्तर 2 से 6 हो जाएगा। प्रोग्राम बदलने के बाद नया ZIP लें।
   फ़ाइल में अंतिम नई पंक्ति समेत 1,024 UTF-8 बाइट तक लिख सकते हैं।
