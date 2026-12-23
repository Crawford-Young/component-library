---
'@crawfordyoung/ui': patch
---

`Button`'s `default`, `destructive` and `secondary` variants have a border in forced colours (Windows
High Contrast), where they used to show as bare text. Nothing changes in normal colours. In
forced colours it is 1px and wins over a border width you set yourself (`border-0`, `border-2`); use
`forced-colors:border-0` to drop it. A button sized by its text grows 2px there.
