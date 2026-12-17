---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` redaction hides hex secret tails it used to leave visible. A hex run now takes its `+` / `-` base64 tail and `=` padding, so a run after a `\b` or `\f` escape no longer leaves `-AbC9` beside the marker (#534). A tail stays visible, as before, when it holds any word a later pass reads a credential by (`password`, `mypwd`, `xsid`, `Bearer`, `name`, …); hex runs inside a kept tail are still hidden. In a decoded form-encoded run the tail may also start at and cross a form `+`, so the run and its whole tail hide together after `%5Cb`, `%5Cf`, `%5Cn` or `%22` (#535); a `+` right after the tail stays as written, and every other pass reads the run decoded as before. Hex digits written as `%XX` escapes after an encoded escape (`%5cn%30%31…`) are read as the digits they encode and hidden when the run is all encoded or alternates (#540); an encoded prefix followed by 30 or more written digits is still left visible (tracked separately).
