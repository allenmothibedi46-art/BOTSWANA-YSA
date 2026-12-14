// Minimal SMTP client (no dependencies). Gmail: implicit TLS on port 465 with an app password
// (Supabase Edge Functions block ports 25 and 587). Local tests: plain connection to Mailpit, no auth.

export type SmtpConfig = { host: string; port: number; tls: boolean; user?: string; pass?: string; from: string; fromName: string };
export type Mail = { to: string; subject: string; text: string; html: string };

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (s: string) => {
  const bytes = enc.encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};
const wrap = (s: string) => s.replace(/.{1,76}/g, "$&\r\n");
const header = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
const clean = (s: string) => s.replace(/[\r\n]+/g, " ").trim(); // no header injection

export class Smtp {
  #conn!: Deno.Conn;
  #buf = "";
  constructor(private cfg: SmtpConfig) {}

  async #read(): Promise<string> {
    const chunk = new Uint8Array(4096);
    for (;;) {
      const lines = this.#buf.split("\r\n");
      // A complete reply ends with a line "NNN text" (a space after the code, not a dash).
      for (let i = 0; i < lines.length - 1; i++) {
        if (/^\d{3} /.test(lines[i]) || /^\d{3}$/.test(lines[i])) {
          const reply = lines.slice(0, i + 1).join("\n");
          this.#buf = lines.slice(i + 1).join("\r\n");
          return reply;
        }
      }
      const n = await this.#conn.read(chunk);
      if (n === null) throw new Error("SMTP connection closed");
      this.#buf += dec.decode(chunk.subarray(0, n));
    }
  }
  async #cmd(line: string | null, expect: number[]) {
    if (line !== null) await this.#conn.write(enc.encode(line + "\r\n"));
    const reply = await this.#read();
    const code = Number(reply.slice(0, 3));
    if (!expect.includes(code)) throw new Error(`SMTP ${line?.split(" ")[0] ?? "greeting"}: ${reply.replace(/\s+/g, " ").slice(0, 200)}`);
    return reply;
  }

  async open() {
    const { host, port, tls } = this.cfg;
    this.#conn = tls ? await Deno.connectTls({ hostname: host, port }) : await Deno.connect({ hostname: host, port });
    await this.#cmd(null, [220]);
    await this.#cmd("EHLO ysa-conference", [250]);
    if (this.cfg.user && this.cfg.pass) {
      await this.#cmd(`AUTH PLAIN ${b64(`\0${this.cfg.user}\0${this.cfg.pass}`)}`, [235]);
    }
  }

  async send(m: Mail) {
    const to = clean(m.to);
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to)) throw new Error("invalid recipient");
    const boundary = `b${crypto.randomUUID().replaceAll("-", "")}`;
    const domain = this.cfg.from.split("@")[1];
    const msg = [
      `From: ${header(this.cfg.fromName)} <${this.cfg.from}>`,
      `To: <${to}>`,
      `Subject: ${header(clean(m.subject))}`,
      `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
      `Message-ID: <${crypto.randomUUID()}@${domain}>`,
      "MIME-Version: 1.0",
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      "",
      `--${boundary}`,
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      wrap(b64(m.text)),
      `--${boundary}`,
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      wrap(b64(m.html)),
      `--${boundary}--`,
      "",
    ].join("\r\n");
    await this.#cmd(`MAIL FROM:<${this.cfg.from}>`, [250]);
    await this.#cmd(`RCPT TO:<${to}>`, [250, 251]);
    await this.#cmd("DATA", [354]);
    // base64 bodies never start a line with ".", so no dot-stuffing is needed.
    await this.#cmd(msg + "\r\n.", [250]);
  }

  async close() {
    try { await this.#cmd("QUIT", [221]); } catch { /* ignore */ }
    try { this.#conn.close(); } catch { /* ignore */ }
  }
}
