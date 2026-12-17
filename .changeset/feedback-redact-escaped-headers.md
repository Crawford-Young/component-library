---
'@crawfordyoung/ui': patch
---

`redactSecrets` (feedback capture) hides the whole value of a credential header that follows a `\u` escape (`x\u000aCookie: Basic …` kept the token after `Basic`, #556) or has an escaped space one JSON level down before its separator (`Cookie \\t : Basic …`, #557). JSON input stays valid JSON.
