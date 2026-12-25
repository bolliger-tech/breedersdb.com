# Unit tests

- Break each rule that you test once and see its test go red. A test can pass for the wrong reason: some components, such as `AttributionInput`, disable their controls with `aria-disabled` on a wrapper, so `element.disabled` is always false.
- Mount and mock through [src/utils/testHelpers.ts](src/utils/testHelpers.ts), and add shared setup there.
- Simulate a pending or stale query with wonka's `makeSubject()`. Keep the subject in one variable: destructuring it breaks the `unbound-method` lint rule.
- To leave a `q-input`, trigger `focusin` and `focusout`, then `await waitPromise(0)`. Quasar emits its `blur` event from these, with a delay, and not from the native `blur`.
