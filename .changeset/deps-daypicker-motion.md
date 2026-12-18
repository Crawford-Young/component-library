---
'@crawfordyoung/ui': patch
---

`DatePicker` / `DateRangePicker` pass their `fromYear` / `toYear` bounds to react-day-picker as `startMonth` / `endMonth` (v10 removed `fromYear` / `toYear`; `startMonth` / `endMonth` work in v9 too). Built and tested against react-day-picker 10 and framer-motion 15; peer ranges (`>=9`, `>=12`) unchanged.
