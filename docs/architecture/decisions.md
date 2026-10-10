# Architecture decisions

1. **Modular monolith first.** One API and one database give transactional order and stock handling. Extract services later, with a reason.
2. **Plain SQL (`pg`) over an ORM.** Checkout needs explicit row locks (`FOR UPDATE`) and transactions; this keeps behaviour obvious.
3. **Stateless JWT plus per-request DB lookup.** Cheap, and role/status changes apply immediately. Trade-off: no refresh or revocation yet.
4. **Money as integer cents; order items snapshot name and price**, so history survives product edits and archiving.
5. **Archive, don't delete, products.** Past orders keep their references.
6. **Payments behind `PaymentProvider`.** Sandbox only; real adapters plug in without touching order code.
7. **Redis optional.** Everything works without it; health reports `not_configured` honestly.
8. **No Python/Java/C++ yet.** Added only when a concrete feature needs them.
