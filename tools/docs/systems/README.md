# Zryna · Two equations · दो समीकरण

[Open the lesson](https://zryna.com/guides/systems/). Compare the ZIP's SHA-256 with
the lesson before extracting it into a fresh directory. Keep the contents together.
Open **learn.html** in a recent browser. It contains the verified program and works
without a network. The examples below also work without the interactive controls.

## पहले दाम निकालें

**learn.html** खोलें और **हिंदी** चुनें। दो कॉपियों और एक पेन का कुल मूल्य 50 है।
एक कॉपी और दो पेन का कुल मूल्य 40 है। कॉपी की कीमत x और पेन की कीमत y मानें।

- `2x + y = 50` को दुगुना करें। फिर `x + 2y = 40` घटाएँ। अब `3x = 60` है।
- कॉपी 20 और पेन 10 का है। दोनों पंक्तियों में मान रखकर जाँचें।
- **चलती गाड़ी** में हल 5/4 और 1/2 है। ये शुरुआती वेग और त्वरण हैं।
- **एक ही रेखा** चुनें। कई हल हैं। दूसरी पंक्ति का कुल 10 करने पर कोई हल नहीं होगा।

ये अभ्यास स्थानीय हैं। इनपुट में −32767 से 32767 तक के पूर्णांक लिखें। JSON में अंग्रेज़ी
अंक रखें। `one` पर ही `x` और `y` का अंश `n` और हर `d` पढ़ें। `line` के लिए एक शर्त बचती है।
`all` में हर जोड़ी और `none` में कोई भी जोड़ी सही नहीं होती।

## Run a batch

Use Node.js 22.22.1 or 24.20.x. In Bash, from the extracted **Zryna-Systems**
folder run these commands.

```sh
sha256sum -c SHA256SUMS
node solve.mjs < requests.jsonl > received.jsonl
cmp expected.jsonl received.jsonl
```

In PowerShell try `Get-Content -LiteralPath .\requests.jsonl | node .\solve.mjs`.
A record describes `a*x + b*y = c` and `d*x + e*y = f`.

```json
{ "op": "system", "a": 2, "b": 1, "c": 50, "d": 1, "e": 2, "f": 40 }
```

Read `ok` first. A successful reply contains `op` and `status`.

| Status | Interpretation                                                                 |
| ------ | ------------------------------------------------------------------------------ |
| `one`  | The exact pair is `x.n/x.d` and `y.n/y.d`. Each denominator is positive.       |
| `line` | Every point satisfying `constraint.a*x + constraint.b*y = constraint.c` works. |
| `all`  | Both equations reduce to 0 = 0, so every pair works.                           |
| `none` | The two constraints are inconsistent.                                          |

Use one flat JSON object per line up to 512 bytes with unique keys and unescaped
ASCII. Supply only the seven required fields in `request.schema.json`. Use plain
decimal integers from −32767 to 32767 without leading zeroes, fractions, exponents
or negative zero. Exit 0 means all records were valid. Exit 1 means at least one
record was rejected. Read its `error.code` and optional `error.field`. Exit 2
means startup or processing failed. Stop and verify the original files.

## Connect one local MCP tool

As in the [local tools guide](https://zryna.com/guides/local-tools/), set up a
separate stdio entry. Use the absolute path of Node as the command and the
absolute path of **this folder's** `serve.mjs` as the only argument.
This entry provides `zryna_system`. Send the six integer fields without `op`
to the named tool. Check for a JSON-RPC error, then `result.isError`, before
reading `result.structuredContent`. Review how your client handles the data.

The process accepts MCP 2026-07-28 requests with metadata or a 2025-11-25 /
2025-06-18 handshake. One UTF-8 JSON-RPC message per line, maximum 16,384
bytes and 24 nesting levels. Calls are sequential with a burst of 64,
replenished at 64 per second. Closing standard input stops the process.
There is no network listener or project-file access.

## Inspect the program

`system.zry` imports `fraction.zry`. Each product has absolute value at most
1,073,676,289. Each difference has absolute value at most 2,147,352,578,
which fits a signed 32-bit integer. The program reduces the ratios without
using floating point. The client checks both equations with wider integers
before returning a unique pair. The drawing uses approximate coordinates.
Keep the exact fractions when using a result in another calculation.

[Rebuild the module from source](https://zryna.com/guides/systems/#run-the-zryna-source)
in a prepared compiler checkout. This package contains an example and no installer.
