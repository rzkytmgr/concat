# Security policy

## Supported versions

concat is a static site with no releases. Only what is currently deployed at https://rzkytmgr.github.io/concat/, built from the `master` branch, gets fixes.

## Reporting a vulnerability

Please report security problems privately through GitHub: open the **Security** tab of this repository and choose **Report a vulnerability**. Don't open a public issue for anything that could be exploited before it's fixed.

A useful report says which tool or page is affected, what input or steps trigger the problem, and what you expected to happen instead. A proof of concept helps but isn't required.

This is a personal project maintained in spare time, so I can't promise a fixed response time. I will acknowledge the report, keep you updated while I work on it, and credit you in the fix if you want that.

## What counts

Since every tool runs in the browser and there's no server, the things I care most about are:

- input or files that make a page leak data, for example XSS through the Markdown preview, SVG handling or any other rendered output
- anything that causes the site to send your input somewhere, or to load code from an unexpected origin
- wrong results from the hashing, HMAC, AES-GCM, password or random-value tools, such as a hash that doesn't match the standard test vectors or randomness that doesn't come from `crypto.getRandomValues`
- problems in the GitHub Actions workflows, such as script injection or overly broad permissions

Bugs that only affect your own browser tab with input you typed yourself, with no way to deliver them to someone else, are usually ordinary bugs. Open a normal issue for those.

## Limits of the crypto tools

The AES-GCM tool derives its key with PBKDF2-HMAC-SHA256 and uses the browser's Web Crypto API. It's meant for convenience, not as a replacement for audited software. The classical ciphers (Caesar, Vigenère, XOR and the rest) are there for puzzles and teaching and give no real protection. Reports that these ciphers are weak aren't vulnerabilities.
