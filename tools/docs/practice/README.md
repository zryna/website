# Practice with Zryna 0.2.3

[हिंदी में पढ़ें](#शुरू-करें)

1. Verify the [0.2.3 Developer Preview](https://github.com/zryna/zryna/releases/tag/v0.2.3)
   using the [installation instructions](https://github.com/zryna/zryna/blob/41c36fef08d2b31b828905ea39cecc9861f720e3/docs/BETA_INSTALLATION.md).
   The compiler is a separate download. Extract this ZIP outside the installation in a new directory.
2. In `Zryna-Practice` verify the remaining files against `SHA256SUMS`. Use Bash or
   PowerShell with the verified installation's `bin` on this session's PATH.
   Confirm `zryna --version` reports 0.2.3.
3. Run these commands from that directory. The first two check the lockfiles.
   The third should return an `i32` value of 2.

```text
zryna package resolve math-lab --source-root . --mode frozen
zryna package resolve measure-lab --source-root . --mode frozen
zryna run src/add.zry --project-root math-lab --profile control-flow-v1 --target javascript --name practice-j-01-1 --export missingAddend --arg=i32:2 --arg=i32:4 --json
```

Open `practice.html` in a browser. Choose an exercise and check your prediction.
Run the displayed command locally and paste only its JSON response. The first
exercise accepts the response from the command above. A fresh name is needed
for a second run. Use **New name** to change it. Check the exit status separately.
The page compares returned values. It cannot authenticate your installation or
the source you ran.

Use JavaScript or WebAssembly on Windows or Linux x86-64. The combined target
also needs the supported Linux x86-64 native toolchain. The positions used as
inputs are in half-centimetres. Velocity is in cm/s, acceleration in cm/s² and
time in whole seconds. All motion starts at position zero with constant acceleration.

Without scripting, use `cases.jsonl`. Each row gives a project, entry file,
exported function, ordered arguments, and a typed expected answer. Follow the
third command, changing the name, path, export and arguments. For example, use
`sumMatches(2, 2, 4)` from the same module. It returns `bool true`.

## शुरू करें

1. ऊपर दिए गए निर्देशों से Zryna 0.2.3 की जाँच और स्थापना करें। अभ्यास की ZIP को
   अलग खाली जगह खोलें। इसमें कंपाइलर शामिल नहीं है।
2. `Zryna-Practice` में `SHA256SUMS` से फ़ाइलें मिलाएँ। इसी फ़ोल्डर में Bash या
   PowerShell खोलें। इस सत्र के PATH में स्थापना का `bin` रखें। `zryna --version` पर
   0.2.3 दिखना चाहिए। ऊपर की तीन कमांड एक-एक करके चलाएँ।
3. `practice.html` खोलें और **हिंदी** चुनें। पहले सवाल का उत्तर 2 है। तीसरी कमांड का
   पूरा JSON डालकर नतीजा मिलाएँ। दोबारा चलाने से पहले **नया नाम** दबाएँ। इस पेज
   से आपके कंपाइलर या सोर्स की पहचान सत्यापित नहीं होती।
4. Windows और Linux x86-64 पर JavaScript और WebAssembly मिलते हैं। तीनों टारगेट
   साथ चलाने के लिए Linux x86-64 का सही native toolchain चाहिए।
5. गाड़ी हर बार शून्य से चलती है। समय पूरे सेकंड में है और स्थिति के इनपुट आधे सेमी
   में हैं। वेग सेमी/सेकंड और स्थिर त्वरण सेमी/सेकंड² में है। स्क्रिप्ट बंद हो तो
   `cases.jsonl` की किसी पंक्ति से तीसरी कमांड में नाम, फ़ाइल, फ़ंक्शन और मान बदलें।
