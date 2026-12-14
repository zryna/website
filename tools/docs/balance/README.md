# Solve for one number

[Open the guide](https://zryna.com/guides/balance/) and compare the ZIP's SHA-256 with the published digest before extracting it. Use a fresh directory. The inner SHA256SUMS covers the other 13 files. It can detect damage after extraction.

Open `learn.html` offline in a browser with WebAssembly and Web Crypto. You can also run these commands with Node.js 22 or 24 inside `Zryna-Balance`. No installation step or external libraries are needed.

```sh
node balance.mjs "2 + ? = 4"
node balance.mjs "(x - 1)(x - 3) = 0" 0 5
node balance.mjs "2x = 3"
node balance.mjs "x + 1 = 1 + x" -2 2
```

Expect one match (2), two matches (1 and 3), no integer match (the ratio is 3/2) and an identity over five integers. Omitting both endpoints selects −1000 through 1000. Include both endpoints to narrow the search.

## Notation

Use one = and the same unknown throughout. The symbols `x`, `X` and `?` all mean the same input. Use decimal integers in English or Devanagari digits, +, -, −, multiplication (*, × or ·), parentheses and a single square (^2 or ²) on a term. A sign applies after a square, so `-x^2` means `-(x^2)`. An integer followed by x and adjacent parentheses may imply multiplication. Write an explicit * when in doubt. Spaces and horizontal tabs are allowed between tokens. Division, decimals, functions and additional variables are outside the lesson.

Use up to 128 UTF-16 code units and eight levels of parentheses. Each literal and each coefficient after an operation on either side must stay within ±10¹². No intermediate product may exceed degree two. Collecting x² and x on the left leaves a target integer on the right. Each of the two collected coefficients must be between −1000 and 1000 and the target must fit signed i32. Each endpoint is an integer from −1000 to 1000 in at most 16 characters.

The reader in `reader.js` performs this translation with exact integer arithmetic. It never executes equation text as code. `equations.zry` implements the search with the existing compiled WebAssembly program. The shared adapter in `solver.js` checks the digests and the exports of the equations and motion modules. The motion source is `main.zry`. Nothing is installed or compiled by these commands.

## Read the output

Each call prints one JSON object. Success has `ok` true. The `request` field can be passed as one JSON line to `solve.mjs`, or remove `op` and pass the other six fields to `zryna_roots` in the separate [local tools](https://zryna.com/guides/local-tools/) download.

- `expanded.left` and `expanded.right` each give the coefficients of x², x and 1, in that order.
- `checked` counts all integers tried. `count` counts matches. `status` is `none`, `one` or `two` with sorted `values`. An identity has `all` and `interval`, even on a one-number interval.
- `witnesses` gives substitutions, or the distinct endpoints for an identity. Each side is a decimal string to preserve large exact values. Every checked input is also substituted back into the original expression.
- A linear equation with a nonzero x coefficient also returns `linear.numerator` and `linear.denominator` in lowest terms. A fraction or a solution outside the selected interval does not count as an integer match.
- Exit 0 means the search completed, including no matches. Exit 2 reports usage or an input error. An input error contains `field`, `code` and a one-based UTF-16 `position`. Combined-coefficient errors point at =. Exit 1 indicates a failed verification. Check the archive again.

## हिंदी में चलाएँ

[डाउनलोड का अंक मिलाएँ](https://zryna.com/guides/balance/#hindi)। ZIP एक नए फ़ोल्डर में खोलें। `Zryna-Balance/learn.html` खोलकर हिंदी चुनें। इंटरनेट की ज़रूरत नहीं है। उसी फ़ोल्डर में यह आदेश भी चला सकते हैं।

```sh
node balance.mjs "२ + ? = ४"
node balance.mjs "x² − ४x = −३" ० ५
```

पहले उत्तर में `values` में 2 मिलेगा। दूसरे में 1 और 3 दोनों हैं। `witnesses` में हर उत्तर के लिए दोनों तरफ़ की सही संख्याएँ देखें। जाँच में हर पूर्णांक को दोनों तरफ़ रखा जाता है। `none` का अर्थ चुनी हुई सीमा में कोई पूर्णांक हल नहीं है। गलत इनपुट मिलने पर `error.field` और `error.position` देखें। गिनती 1 से शुरू होती है। यह अभ्यास की लिखावट है। Zryna प्रोग्राम का स्रोत `equations.zry` में है।
