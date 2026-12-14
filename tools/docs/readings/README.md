# Two readings · दो माप

Extract the whole folder. Open **learn.html** in a recent browser with JavaScript and
WebAssembly. Switch between English and हिंदी without losing your inputs. No server
or installation is needed. The page reads the embedded module locally.

फ़ोल्डर निकालें और **learn.html** खोलें। **हिंदी** चुनें। समय पूरे सेकंड में और स्थिति
पूरे या आधे सेंटीमीटर में लिखें। 1 सेकंड पर 1.5 cm और 2 सेकंड पर 3.5 cm रखिए।
अब 3 सेकंड पर स्थिति 6 cm मिलेगी। हर सेकंड का सटीक मान तालिका में है।
एक ही समय पर दो अलग स्थान असंभव हैं। उसी माप को दोहराने से नई जानकारी नहीं मिलती।

## Use the command line

With Node.js 22.22.1, run these commands in Bash from the extracted directory.

```sh
sha256sum -c SHA256SUMS
node solve.mjs < requests.jsonl > actual.jsonl
cmp expected.jsonl actual.jsonl
echo '{"op":"fit","t1":1,"h1":3,"t2":2,"h2":7,"at":3}' | node solve.mjs
```

The last command prints one line.

```json
{
  "ok": true,
  "op": "fit",
  "status": "one",
  "velocityCmPerSecond": { "n": 5, "d": 4 },
  "accelerationCmPerSecond2": { "n": 1, "d": 2 },
  "at": 3,
  "positionCm": { "n": 6, "d": 1 }
}
```

Each pair `n` and `d` is a reduced fraction with a positive denominator.
The two observations use **half-centimetres**. For 1.5 cm enter `h1: 3` in the
record. The browser accepts centimetres and converts them for you.
The starting position is zero. Acceleration is constant.

| Field      | Allowed values                               |
| ---------- | -------------------------------------------- |
| op         | `"fit"`                                      |
| t1, t2, at | Integers from 0 to 20 seconds                |
| h1, h2     | Integers from −3000 to 3000 half-centimetres |

The limits apply to the observations. A prediction in **centimetres** can exceed
these bounds. The Zryna code advances the position in one-second steps.
The client checks both inputs and the prediction with exact integer products.

- `one` gives one solution and the position at the requested time.
- `many` means the readings do not determine both unknowns. Measure at two
  distinct positive times.
- `none` means a measurement contradicts the origin or another measurement.

Each line must be one flat ASCII JSON object of at most 512 bytes, excluding the
line ending. Use each key once, no escapes, and integers such as `0` and `-7`.
The reader also checks the original spelling. It rejects forms such as `-0`,
`2.0` and `2e0` that the JSON schema alone cannot distinguish. A rejected record
returns `ok: false` and an error code. The batch continues after a bad record.
Exit 0 means all records were valid, including `none` and `many`. Exit 1 indicates
a rejected record. Exit 2 indicates incorrect invocation or a processing failure.

## Reproduce the module

Use the Zryna compiler source at revision
[41c36fef](https://github.com/zryna/zryna/tree/41c36fef08d2b31b828905ea39cecc9861f720e3).
Follow `docs/GETTING_STARTED.md` there. Save `fit.zry` and `fraction.zry` together
in `examples/motion/`. Run from the compiler root in Bash with a fresh build name.

```bash
NODE="$(node -p 'process.execPath')"
cargo run --locked -p zryna -- build examples/motion/fit.zry \
  --profile control-flow-v1 --target webassembly --node "$NODE" --name readings-1
sha256sum .zryna/out/readings-1.build/webassembly/readings-1.wasm
```

Expected SHA-256 is `04af0dbb8feab981ac73a5117957b867754d864979ab1a45294adb86e761e5ec`.
The original sources and module are included alongside this lesson.
