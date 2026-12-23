---
'@crawfordyoung/ui': minor
---

`MobileNav`, `MobileNavTrigger`, `MobileNavContent`, `MobileNavItem` and `MobileNavClose`: a site header's menu for phones. A 44px menu button opens a full-screen list of links below `md` (768px). Links are yours: an `<a href>`, or a framework `Link` through `asChild`; `isActive` marks the current page. `MobileNavClose` makes a brand link in the top row close the menu, `actions` holds controls beside the close button, and `navLabel` names the `<nav>`. The menu closes on a chosen link, Escape, the close button, Back or Forward, and when the viewport reaches `md`. Focus returns to the menu button without scrolling the page, except after a chosen link: then Tab goes on from an in-page link's target, and focus your app moved stays where it is.
