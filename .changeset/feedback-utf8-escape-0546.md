---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` redaction no longer leaves part of a percent-encoded UTF-8 character behind when a hidden hex or base64 run starts in the escape of that character's last byte (`caf%C3%A9<run>` gave `caf%C3[redacted]` and `%E2%80%9C<run>` gave `%E2%80[redacted]`, which `decodeURIComponent` rejects). The marker now also replaces the escapes of the character's lead byte and any continuation bytes before that one, together with the `%5C` and backslash runs before them, so the text decodes. Only bytes that form one valid 2-, 3- or 4-byte UTF-8 sequence with that escape are taken (upper- or lowercase hex); a stray, overlong or cut-short byte stays as before.
