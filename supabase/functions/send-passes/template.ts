// Pass email wording. Approved by the user 2026-12-14, with a line confirming attendance (sent to verified people only).
// Facts used: event name, theme, 17–21 Dec 2026, Palapye (project-context.md); venue Majestic 5 Hotel
// (user, D-008). Nothing else about the event is stated here: arrival times etc. are for the user to add.

export type Person = { firstName: string; fullName: string; registrationNumber: string; passUrl: string };

export function subject(p: Person) {
  return `Your YSA Conference 2026 pass: ${p.fullName}`;
}

export function text(p: Person) {
  return `Dumela ${p.firstName},

Thank you for registering for the Botswana YSA Conference 2026, "Known by Name, Refined for Purpose", 17–21 December at Majestic 5 Hotel, Palapye. Your place at the conference is confirmed.

This is your personal conference pass:
${p.passUrl}

At check-in, open the link and show the QR code on your phone. No phone or no data? Just give your name at the desk.

Name: ${p.fullName}
Registration number: ${p.registrationNumber}

Please don't share this link: it is your pass.

See you in Palapye!
YSA Conference 2026
`;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function html(p: Person) {
  const f = { first: esc(p.firstName), full: esc(p.fullName), num: esc(p.registrationNumber), url: esc(p.passUrl) };
  return `<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f4f4f2;font-family:Arial,Helvetica,sans-serif;color:#141414">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px">
<tr><td style="padding:28px 28px 8px">
<p style="margin:0;color:#1e4fc2;font-weight:bold">Botswana YSA Conference 2026</p>
<p style="margin:2px 0 20px;color:#5b5b5b;font-size:14px">Known by Name, Refined for Purpose · 17–21 December · Majestic 5 Hotel, Palapye</p>
<p style="margin:0 0 14px">Dumela ${f.first},</p>
<p style="margin:0 0 20px">Thank you for registering. Your place at the conference is confirmed. This is your personal conference pass:</p>
<p style="margin:0 0 20px"><a href="${f.url}" style="display:inline-block;background:#1e4fc2;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:8px">Open my pass</a></p>
<p style="margin:0 0 20px">At check-in, open the link and show the QR code on your phone. No phone or no data? Just give your name at the desk.</p>
<p style="margin:0 0 4px;font-size:14px">Name: <strong>${f.full}</strong></p>
<p style="margin:0 0 20px;font-size:14px">Registration number: <strong>${f.num}</strong></p>
<p style="margin:0 0 20px;font-size:13px;color:#5b5b5b">Please don't share this link: it is your pass. If the button doesn't work, copy this address into your browser:<br>${f.url}</p>
<p style="margin:0 0 24px">See you in Palapye!<br>YSA Conference 2026</p>
</td></tr></table></td></tr></table></body></html>`;
}
