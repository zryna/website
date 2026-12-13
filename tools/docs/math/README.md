# Zryna गणित और गति · Math and motion

ZIP को अलग फ़ोल्डर में निकालें। **learn.html** को किसी आधुनिक browser में खोलें।
इसमें सभी छह अभ्यास हिंदी में हैं। यह फ़ाइल अकेली भी चलती है। JavaScript और
WebAssembly उपलब्ध होने चाहिए। कोई सर्वर, खाता या इंटरनेट कनेक्शन ज़रूरी नहीं है।

1. पहली संख्या 2 और योग 4 रखें। उत्तर 2 है। 2 को वापस जोड़ने पर 4 आता है।
2. “समीकरण के हल” में x² − 5x + 6 = 0 के लिए 2 और 3 आज़माएँ।
3. “पहुँचने का समय” में शुरुआती वेग −4 cm/s, त्वरण 2 cm/s² और लक्ष्य −6 आधे cm रखें।
   गाड़ी −3 cm पर 1 और 3 सेकंड के बाद पहुँचती है। स्थिति की तालिका में दोनों समय देखें।

फ़ॉर्म में आप ० से ९ या 0 से 9 तक के अंक लिख सकते हैं। JSON में ASCII और
बिना दशमलव बिंदु वाले पूर्णांक लिखें। इन उदाहरणों में सामान्य जोड़ की सीमा
signed i32 है। अगर `wrapped` सही है, तो मशीन का उत्तर 32 बिट में घूमकर आया है।
किसी छोटे interval में हल न मिलने से बाहर के मानों के बारे में पता नहीं चलता।

## Use it from a program

Extract this folder and open **learn.html** for the Hindi browser lessons. The page
uses two embedded, import-free WebAssembly modules. Use the command line for a
batch in any language. The command uses only Node.js and the supplied files.
Keep the files together. No package installation is needed.

With Node.js 22.22.1, from the extracted folder on Linux or macOS, run

```sh
node solve.mjs < requests.jsonl > results.jsonl
cmp expected.jsonl results.jsonl
```

In Windows PowerShell, run

```powershell
Get-Content -LiteralPath .\requests.jsonl | node .\solve.mjs
```

Use one object per line. Keep each line to 512 ASCII bytes or fewer. Use distinct keys,
no escapes and plain decimal integers. See [the request schema](request.schema.json)
for ranges. Put the lower bound first. The adapter checks the spelling of numbers,
duplicate keys and interval order in addition to the shape described by the schema.

| Operation  | Question                                         | Unit                        |
| ---------- | ------------------------------------------------ | --------------------------- |
| `addend`   | What must I add to a known number?               | Signed i32 with a wrap flag |
| `evaluate` | What is the polynomial worth at x?               | Integer                     |
| `roots`    | Which integers in the interval reach the target? | Inclusive endpoints         |
| `position` | Where is the cart after this many seconds?       | Half centimetres            |
| `velocity` | What initial velocity reaches this position?     | cm/s                        |
| `time`     | When does the cart reach this position?          | Whole seconds, 0–60         |

Check `ok` first. A valid response has `status` equal to `value`, `none`, `one`, `two`
or `all`. For `all`, read the inclusive `interval` and `count`. An empty solution set
and a rejected request are different results. Exit 0 means all requests were valid.
Exit 1 means one or more lines were rejected. Exit 2 means the batch is incomplete.

Both .zry files were compiled with [Zryna source revision 41c36fef](https://github.com/zryna/zryna/tree/41c36fef08d2b31b828905ea39cecc9861f720e3).
Editing a source file requires rebuilding its module with the compiler. See the
[integer equations](https://zryna.com/guides/equations/) and
[motion](https://zryna.com/guides/motion/) walkthroughs. The archive contains examples,
not an installer. Check the ZIP digest on [the download page](https://zryna.com/guides/ganit/)
before use. Its internal SHA256SUMS can help detect an incomplete extraction.
