---
'@crawfordyoung/ui': patch
---

Feedback capture: an XHR re-opened from a `loadstart` listener, which runs inside `send()`, now records the request it cancelled as a network error (status `null`) instead of leaving it to be finished by the next request's `loadend`; a send nested in that listener is recorded as the XHR's current request, and the outer send no longer overwrites it (#490). Releasing the last hold now stops listening to every request still in flight, so one re-opened after a reinstall never finishes an entry of the old install, and a request superseded through a native `open` the app saved before install is recorded as cancelled rather than taking the next request's status (#486). Uninstall now deletes the own `open` / `send` / `abort` copy the patch created on an `XMLHttpRequest` prototype that inherited the method, so each method's own-property descriptor is as it was before install (#491).
