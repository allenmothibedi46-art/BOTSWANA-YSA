# Botswana YSA Conference 2026 — Registration Prototype

## What is included
- Conference landing page
- Mobile-friendly registration form
- Profile picture upload + preview
- Church information
- Attendance/activity preferences
- Dietary and emergency-contact fields
- P250 registration information
- Automatic registration number
- QR code generation
- Digital participant conference tag
- Print / Save as PDF option
- Browser-local prototype storage

## How to open
1. Extract this folder.
2. Open the folder in VS Code.
3. Open `index.html` in your browser.
4. For the QR code, the browser needs internet access because this prototype loads the QR library from jsDelivr.

## Important before real deployment
This is a prototype. It stores information in the browser only. For an actual conference, we should next connect:
- a secure database,
- secure organizer authentication,
- real payment verification,
- secure image storage,
- QR verification/check-in,
- organizer dashboard,
- privacy/consent controls.

Do not use real participant data in this prototype until the secure backend and appropriate event authorization are in place.
