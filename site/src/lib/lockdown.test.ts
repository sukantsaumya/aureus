import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { withPolicy } from '../../scripts/lockdown.mjs';

const page = (body: string) => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>x</title></head><body>${body}</body></html>`;
const sha = (s: string) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;

describe('content security policy', () => {
  it('comes first and lists exactly the inline scripts that run', () => {
    const out = withPolicy(page('<script>a()</script><script type="module">b()</script><script>a()</script><script src="/x.js"></script><script type="application/ld+json">{}</script>'));
    expect(out).toMatch(/<meta charset="utf-8"><meta http-equiv="Content-Security-Policy"/);
    expect(out.match(/'sha256-[^']+'/g)).toEqual([sha('a()'), sha('b()')]);
    const scripts = out.match(/script-src [^;]*/)![0];
    expect(scripts).not.toContain('unsafe');
  });

  it('lets pages reach the accounts host only when there is one', () => {
    expect(withPolicy(page(''), 'https://abc.example.com/x')).toContain("connect-src 'self' https://cloudflareinsights.com https://abc.example.com;");
    expect(withPolicy(page(''), '')).toContain("connect-src 'self' https://cloudflareinsights.com;");
  });

  it('stops the build rather than leave a page without one', () => {
    expect(() => withPolicy('<html></html>')).toThrow();
  });
});
