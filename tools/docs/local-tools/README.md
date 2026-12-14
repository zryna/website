# Zryna · Eight local calculations · आठ स्थानीय गणनाएँ

A small MCP stdio example for the [input lesson](https://zryna.com/guides/compute/).
The included Zryna programs have already been compiled to WebAssembly. Use Node.js
22.22.1 or 24.20.x. No package installation, model account or network connection is
needed to run the calculations. An MCP client may have its own data policy.

## पहले आज़माएँ

ZIP का SHA-256 [पाठ](https://zryna.com/guides/local-tools/#hindi) से मिलाकर इसे एक
नए फ़ोल्डर में निकालें। `Zryna-Tools` में Bash खोलें और यह चलाएँ।

```sh
sha256sum -c SHA256SUMS
node serve.mjs < demo.jsonl
```

PowerShell में उदाहरण चलाने के लिए `Get-Content -LiteralPath .\demo.jsonl | node .\serve.mjs`
लिखें। हर पंक्ति के `result.structuredContent` को पढ़ें।

1. `2 + x = 4` में `x = 2` सही है। `matches` का मान `true` मिलेगा।
2. `3 × x + 2 = 8` का हल भी 2 है। यहाँ अनुमान 1 दिया है। `matches` का मान `false` मिलेगा।
3. एक गाड़ी मूल बिंदु से चली। एक सेकंड पर उसकी स्थिति 1.5 सेमी और दो सेकंड पर 3.5 सेमी है।
   आधे सेंटीमीटर में लिखे इन मापों के लिए `h1=3` और `h2=7` हैं। समान त्वरण मानने पर
   शुरुआती वेग 5/4 सेमी/सेकंड, त्वरण 1/2 सेमी/सेकंड² और तीसरे सेकंड की स्थिति 6 सेमी है।

क्लाइंट में केवल अपना भरोसेमंद स्थानीय Node प्रोग्राम चुनें। उसके बाद अलग तर्क में
`serve.mjs` का पूरा रास्ता दें। कोई कुंजी, पासवर्ड या निजी प्रोजेक्ट इसमें न डालें।
फ़ाइलें बदल गई हों तो क्लाइंट रोककर मूल ZIP फिर जाँचें।

## Try the examples

Verify the ZIP against the digest on the [guide](https://zryna.com/guides/local-tools/)
before extracting into a new directory. From that directory, compare all 32
answers to the fixed reference file in Bash.

```sh
node serve.mjs < requests.jsonl > received.jsonl
cmp expected.jsonl received.jsonl
```

The three records in `demo.jsonl` check two guesses and estimate a cart's
position. For the first, `zryna_linear` solves `x + 2 = 4` and checks the guess 2.

```json
{ "ok": true, "op": "linear", "status": "one", "value": 2, "matches": true }
```

## Use with a client

Choose a local standard-stream transport. Select the absolute path of your Node executable
as the command. Supply the absolute path of this folder's `serve.mjs` as its single argument.
Keep the files together. Review the proposed operations and inputs before authorizing them.
Use `tools/list` to read the schemas. Send only the named arguments to `tools/call`.

| Name             | Integer arguments                   | How to read a success                                                                             |
| ---------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------- |
| `zryna_linear`   | a, b, c, optional x                 | Solve `a*x + b = c` as exact integers. Only `one` gives `value`. A supplied guess adds `matches`. |
| `zryna_addend`   | known, total                        | `values[0]` uses signed wrapping. Inspect `wrapped`. For exact arithmetic use linear with a=1.    |
| `zryna_evaluate` | a, b, c, x                          | `value` is `a*x*x + b*x + c`.                                                                     |
| `zryna_roots`    | a, b, c, target, low, high          | Integer inputs in the inclusive range with polynomial value equal to target. Require low ≤ high.  |
| `zryna_position` | initial, acceleration, seconds      | Divide `value` by 2 to get centimetres.                                                           |
| `zryna_velocity` | targetHalfCm, acceleration, seconds | Possible initial velocities in cm/s.                                                              |
| `zryna_time`     | initial, acceleration, targetHalfCm | Matching whole seconds from 0 through 60.                                                         |
| `zryna_fit`      | t1, h1, t2, h2, at                  | For one model, read `n/d` for velocity, acceleration and predicted position in centimetres.       |

The motion examples start at zero and assume constant acceleration. `initial` is
in cm/s, `acceleration` in cm/s². `targetHalfCm`, `h1` and `h2` count half-centimetres.
The fit times and `at` are whole seconds from 0 through 20. The listed schemas
give each field's limits. A returned interval includes both endpoints.

Check for JSON-RPC errors first, then `result.isError`. A tool input error includes
a short correction in `content`. A successful reply includes the same JSON in
`structuredContent` and as one text item. Read `status` before using any answer.
An equation may have `none`, `one`, `two` or `all` solutions. `outside` means an exact
integer exists beyond the signed range. For a fit, `many` means more information
is needed. A wrong guess is a valid observation.

## Transport and limits

- [2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning) uses request metadata. `server/discover` is optional. See `demo.jsonl`.
- [2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) and [2025-06-18](https://modelcontextprotocol.io/specification/2025-06-18/basic/lifecycle) use `initialize` and `notifications/initialized`. Only fixed tools are offered.
- Each line carries one UTF-8 JSON-RPC request or notification. Use LF or CRLF. Maximum 16,384 bytes excluding the delimiter, 24 levels of nesting, unique object keys and string or safe integer IDs. Write integers in plain decimal with no exponent, fraction or negative zero.
- Calls run sequentially. Each process has a burst of 64 calls, replenished at 64 per second. Wait and retry after a limit error. Close standard input to finish.
- The process reads the bundled schema, scripts and four fixed modules. It accepts no arbitrary code, paths, URLs or commands. It opens no network listener and writes no project files. A startup or consistency failure exits with status 2. Stop and check the files before using any output.

This is a local exercise. It does not install a compiler or change the supported Zryna profiles.
