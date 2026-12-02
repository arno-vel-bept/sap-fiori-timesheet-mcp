# TLS fixtures (test-only)

A throwaway chain for `test/tls-chain.test.ts`: `root.pem` → `inter.pem` (also `inter.der`) →
`leaf.pem` (localhost / 127.0.0.1, `leaf.key`). The leaf's AIA "CA Issuers" URL is
`http://ca.test.invalid/inter.crt`; the test serves `inter.der` for it. The CA keys were
discarded after signing. Nothing here is trusted outside the test process.

Regenerate (100-year validity, P-256) with `openssl` if they ever need to change — the
commands are in the commit that added this folder.
