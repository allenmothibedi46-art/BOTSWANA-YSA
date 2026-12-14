Third-party files, copied unchanged from npm so the staff app needs no CDN (CSP: scripts from 'self' only).
- supabase-js-2.120.0.umd.js: @supabase/supabase-js 2.120.0, dist/umd/supabase.js (MIT)
- qrcode-generator-2.0.4.mjs: qrcode-generator 2.0.4, dist/qrcode.mjs (MIT, Kazuhiko Arase)
- jsqr-1.4.0.js: jsqr 1.4.0, dist/jsQR.js (Apache-2.0). Camera QR fallback where BarcodeDetector is missing (iPhone).
  npm integrity sha512-dxLob7q65Xg2DvstYkRpkYtmKm2sPJ9oFhrhmudT1dZvNFFTlroai3AWSpLey/w5vMcLBXRgOJsbXpdN9HzU/A== (checked 2026-12-14)
- ../fonts/poppins-latin-*.woff2: @fontsource/poppins 5.3.1 (SIL Open Font License 1.1, see POPPINS-OFL.txt)
To update: `npm pack <pkg>@<version>`, copy the same file, change the version in the file name and here.
