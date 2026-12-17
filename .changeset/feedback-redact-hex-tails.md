---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` redaction hides hex secret tails it used to leave visible: a hex run takes its `+` / `-` base64 tail and `=` padding, so a run after a `\b` or `\f` escape no longer leaves `-AbC9` beside the marker (#534); a tail holding a credential name (`<hex>+password=…`) stays, so the value after the name is still hidden; in form-encoded text every `+` in a hex run's tail stays a plus, so the run and its whole tail hide together after `%5Cb`, `%5Cf`, `%5Cn` or `%22` (#535); and hex digits written as `%XX` escapes after an encoded escape (`%5cn%30%31…`) are read as the digits they encode and hidden (#540).
