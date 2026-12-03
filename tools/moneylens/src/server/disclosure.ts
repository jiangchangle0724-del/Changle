/**
 * How to report a security problem (SEC-14): `/.well-known/security.txt` (RFC 9116) and the short policy it names, in
 * English and Chinese. Served by the Worker itself, whatever the gate says, so they are there even while MoneyLens is
 * shut. Both addresses forward to the operator (Cloudflare Email Routing, set up 3 December 2026).
 *
 * `Expires` must stay less than a year ahead: renew it with the monthly check (docs/moneylens/runbooks.md).
 */

export const SECURITY_TXT_PATH = "/.well-known/security.txt";
export const POLICY_PATH = "/.well-known/security-policy.txt";

export const SECURITY_TXT = `# 心里有数 · MoneyLens, money.changle.ca
# Found a security problem? Write to the address below. The policy says what to send and what not to do.
# 发现安全问题？请写信到下面的地址。怎么报告、哪些事不要做，见 Policy。
Contact: mailto:security@changle.ca
Expires: 2027-12-01T00:00:00.000Z
Preferred-Languages: en, zh
Canonical: https://money.changle.ca${SECURITY_TXT_PATH}
Policy: https://money.changle.ca${POLICY_PATH}
`;

export const POLICY = `心里有数 · MoneyLens (money.changle.ca): reporting a security problem
心里有数 · MoneyLens（money.changle.ca）：报告安全问题

English

Write to security@changle.ca. Say what you found, how to see it again, and what it could let someone do.

Please:
- Use only your own account and made-up records. Never send anyone's real financial records, and stop as soon as you
  see data that is not yours.
- Don't try to change or delete data that is not yours, slow the service down, send spam, scan it at high volume, or
  trick the people who run it.
- Give us time to fix it before you tell anyone else.

We aim to answer within 5 business days, say what we will do, and tell you when it is fixed. There is no bug bounty.

Questions about your personal information: privacy@changle.ca.

中文

请写信到 security@changle.ca，说明发现了什么、怎样重现、可能让人做到什么。

请：
- 只用你自己的账号和编出来的记录。不要发送任何人的真实财务记录；一看到不属于你的数据就停下。
- 不要试图修改或删除不属于你的数据，不要拖慢服务、群发垃圾信息、大量自动扫描，也不要欺骗运营的人。
- 修好以前，先不要告诉别人。

我们争取在 5 个工作日内回复，说明会怎么处理，修好后告诉你。没有漏洞奖金。

关于你的个人信息的问题：privacy@changle.ca。
`;

/** The text for one of the two paths, or null for any other path. */
export function disclosure(path: string): string | null {
  return path === SECURITY_TXT_PATH ? SECURITY_TXT : path === POLICY_PATH ? POLICY : null;
}
