# Zryna · Find an input · अज्ञात मान निकालें

Extract the folder. Open **learn.html** in a current browser with WebAssembly.
The page includes the four compiled modules and works offline. Choose an example,
change a number and check your answer. The JSON panel has eight operations.
Loading an example runs it. After editing a request, choose **Run request**.

फ़ोल्डर निकालें। **learn.html** खोलकर **हिंदी** चुनें। अगर `2 + x = 4` है तो
`x = 4 − 2 = 2` होगा। अब तीन बराबर थैले चुनें। `3 × x + 2 = 8` में भी
`x = 2` मिलता है। जाँच के लिए x में 1 डालें। परिणाम 5 है, इसलिए उत्तर गलत है।
खानों में ० से ९ और 0 से 9 दोनों चलेंगे। JSON में 0 से 9 का ही प्रयोग करें।

## Run a batch

Use a terminal with Node.js 22.22.1 or 24.20.x. From the extracted directory in Bash run

```sh
sha256sum -c SHA256SUMS
node solve.mjs < requests.jsonl > actual.jsonl
cmp expected.jsonl actual.jsonl
echo '{"op":"linear","a":3,"b":2,"c":8,"x":1}' | node solve.mjs
```

The last request has one answer. The proposed value fails.

```json
{ "ok": true, "op": "linear", "status": "one", "value": 2, "matches": false }
```

The client reads one object per line and prints one result per line in order.
Use at most 512 ASCII bytes per line excluding LF or CRLF. Keys must be unique
and unescaped. Write integers in decimal without fractional parts, exponents,
leading zeroes or negative zero. Only the listed fields are accepted.
`request.schema.json` describes shape and bounds. Also enforce these spelling
rules, the line limit and `low <= high` before accepting external input.

- Exit 0 means all records were valid. An equation can have no solution.
- Exit 1 means an invalid record returned `ok: false` and an error code. Remaining lines still run. A blank line and empty input both produce errors.
- Exit 2 means a usage, file, module, consistency or stream failure. Discard any partial output.

## Pick an operation

All fields below are integers. Include `op` in every record. A signed input
ranges from −2147483648 to 2147483647. See `requests.jsonl` and `expected.jsonl`
for 32 pairs in matching order.

| op       | Inputs                                                               | Answer                                                                   |
| -------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| linear   | signed a, b, c and optional x                                        | Solve a × x + b = c exactly. Check x when supplied.                      |
| addend   | signed known, total                                                  | Missing term under wrapping addition. Inspect `wrapped`.                 |
| evaluate | a, b, c, x in −1000…1000                                             | Value of ax² + bx + c.                                                   |
| roots    | a, b, c, low, high in −1000…1000 and signed target                   | All integer x in the inclusive interval where ax² + bx + c = target.     |
| position | initial, acceleration, seconds                                       | Position in half-centimetres.                                            |
| velocity | targetHalfCm, acceleration, seconds                                  | Possible starting velocities in cm/s.                                    |
| time     | initial, acceleration, targetHalfCm                                  | All matching whole seconds.                                              |
| fit      | t1, t2, at in 0…20 seconds and h1, h2 in −3000…3000 half-centimetres | Initial velocity, acceleration and position in cm at the requested time. |

For `linear` read `value` only on `one`. The other possibilities are `none`
(no integer), `all` (every allowed input) and `outside` (exact integer beyond
the signed input range). The optional `matches` flag always checks the full
equality. Use `a = 1` and `b = known` to solve an addition without wrapping.

For motion the cart starts at zero with constant acceleration. For `position`,
`velocity` and `time` use `initial` in −100…100 cm/s, `acceleration` in −10…10
cm/s², `seconds` in 0…60 and a signed `targetHalfCm`. A list of hits uses
`values`. If all inputs work, read `interval` and `count` instead.
For `fit`, `none` signals a conflict and `many` means more information is
needed. With `one`, read each pair as `n / d` with a positive denominator.

## Inspect or reproduce

Five Zryna source files accompany the modules. The client checks their module
digests, imports and exports before running. It independently checks a proposed
linear answer using integer products. The browser and command use the same
calculation code. SHA256SUMS covers each file except itself.

Use compiler revision `41c36fef08d2b31b828905ea39cecc9861f720e3`.
Follow the source checkout instructions in that revision, then copy all five
.zry files to a new `examples/motion/` folder. From the compiler root run

```sh
NODE="$(node -p 'process.execPath')"
for name in motion equations fit linear; do
  cargo run --locked -p zryna -- build "examples/motion/$name.zry" \
    --profile control-flow-v1 --target webassembly --node "$NODE" --name "$name-1"
  sha256sum ".zryna/out/$name-1.build/webassembly/$name-1.wasm"
done
```

Use fresh build names on a repeat. Compare each hash with the corresponding
.wasm entry in SHA256SUMS. The helper fraction.zry is imported by fit.zry.
