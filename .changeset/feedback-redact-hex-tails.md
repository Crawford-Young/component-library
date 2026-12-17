---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` redaction hides hex secret tails it used to leave visible. A hex run now takes its `+` / `-` base64 tail and `=` padding, so a run after a `\b` or `\f` escape no longer leaves `-AbC9` beside the marker (#534). A tail stays visible, as before, when it holds any word a later pass reads a credential by (`password`, `mypwd`, `xsid`, `Bearer`, `name`, …) or when, in a decoded form-encoded run, a form `+` follows it. Hex runs inside a kept tail are still hidden. In form-encoded text that writes no `%2B`, every `+` in an unnamed hex tail stays a plus, so the run and its whole tail hide together after `%5Cb`, `%5Cf`, `%5Cn` or `%22` (#535). Text that writes `%2B` keeps it as written, so `sid%2Bx=` stays one name. Hex digits written as `%XX` escapes after an encoded escape (`%5cn%30%31…`) are read as the digits they encode and hidden (#540).
