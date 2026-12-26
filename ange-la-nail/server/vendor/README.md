These unmodified MIT-licensed ES modules ship with the local launcher so that QR setup works offline. The QR value never goes to an external service.

- [OTPAuth 9.6.0](https://www.npmjs.com/package/otpauth/v/9.6.0) from dist/otpauth.node.mjs uses Node crypto. See LICENSE-OTP.md.
- [qrcode-generator 2.0.4](https://www.npmjs.com/package/qrcode-generator/v/2.0.4) from dist/qrcode.mjs. See LICENSE-QR.md.

To update, install pinned versions in a separate temporary directory, copy these two Node-compatible modules with their licences and run both test suites.
