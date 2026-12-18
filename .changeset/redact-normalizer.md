---
'@crawfordyoung/ui': patch
---

Feedback redaction reads credential names after decoding (#596): one normalizer decodes `%XX`, `\uXXXX` and JSON string escapes at any nesting level, and reads CR / CRLF / tab / whitespace around separators as a gap. Names are matched on the decoded text (JSON keys, headers, form and query names, prose, URL userinfo, HTML `value` / `content` attributes). An offset map cuts the original characters, so an escaped key keeps its spelling and valid JSON still parses. It runs before and after the regex passes. This fixes the leaks in #480, #488, #489, #493, #504, #510, #511, #560, #566, #567, #572, #574, #576, #577, #581, #583–#588, #592 and #595. Some text is now hidden that was kept before (for example, a 32+ digit hex run written with `%XX` takes its tail). Worst-case redaction time at the 150,000-character cap rises from ~20 ms to ~180 ms.
