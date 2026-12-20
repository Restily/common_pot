# Common Pot

A group collects money for a shared goal on shielded Zcash. Every member can check each payment in and out. Nobody outside can read them.

- **Event:** Zcash Build Weekend, December 2026
- **Category:** Governance & Coordination (community funding coordination)
- **Network:** Zcash testnet, with real transactions
- **License:** MIT

## 1. Team

| Name | Role |
| --- | --- |
| Timur Davletkulov | Developer |
| Dinar Gabdrafikov | Developer |

## 2. Project description

**The problem.** A class collects for a trip, a club for equipment, neighbours for a repair. The money usually goes to one person's bank card, and after that everyone takes that person's word for how much came in and where it went. Doing it on a transparent blockchain fixes the trust and breaks the privacy: anyone can look up who gave what.

**Who it is for.** Classes, student clubs, apartment buildings and other small groups that collect money for one goal and have an organizer.

**How it works**

1. The organizer opens the site, names the goal, the deadline and the members, and gets a private **control link**. There is no account: the link is the fund. It opens the fund on any device.
2. Each member gets a link of their own, with the fund's **viewing key** in it. They pay by QR code from a Zcash wallet, or with a small test wallet inside the page.
3. When the goal is reached, the organizer can pay from the fund. Each payment needs a reason, which goes into its encrypted memo.
4. If the deadline passes without reaching the goal, one button returns the contributions. Each member's return address travels inside their own encrypted payment.
5. Whenever a member opens their link, their own browser rebuilds the books from the Zcash chain. The organizer cannot show them something else.

**There is no server.** The site is a set of static files. Wallets, keys and proofs run in the reader's browser, and the keys are in the part of the link after `#`, which browsers do not send.

**What the audit checks**

| Check | What it catches |
| --- | --- |
| Money in, minus money out, equals what is left | Books that do not add up |
| Every payment out has a reason | Money taken with no explanation, even when the sender hid the recipient from the viewing key: the missing amount still shows |
| Nothing was spent before the goal was reached | Spending a fund that should have been refunded |
| No refund is larger than the contribution | Money leaving as a false refund |

## 3. Zcash integration

| Zcash feature | What it does here |
| --- | --- |
| Shielded payments | Hide amounts, reasons and people from outsiders |
| Unified full viewing key | Is the membership card: it shows every payment in and out, and cannot spend |
| Diversified addresses | One for each member, so a payment is credited without asking who sent it. Outsiders cannot link them |
| Encrypted memos | Keep the reason of an expense inside the payment, and carry the return address of a contribution |
| ZIP-321 payment links | The QR code a member pays, with the amount and the memo filled in |

**Tools.** [`@zcashlabs/zcash.js`](https://www.npmjs.com/package/@zcashlabs/zcash.js) 2.0.1 for wallets, proofs and scanning. Browsers reach the network through the public gRPC-Web server `zcash-testnet.chainsafe.dev`, and the command-line audit through `testnet.zec.rocks`.

**What Zcash guarantees.** Outsiders cannot read the amounts, memos or parties of these payments. The viewing key cannot spend. A payment, once in a block, cannot be edited.

**What the app enforces.** The goal, the deadline, the required reason and the refund rules. An organizer who takes the recovery phrase to another wallet can break them, and the audit then shows it.

**Who sees what**

| Who | What they see |
| --- | --- |
| Outsiders | That some shielded transactions happened, and their network fees |
| Members | All amounts, reasons, recipients' addresses and the balance. The pages number the members and name nobody |
| The organizer | All of that, and which member gave what |
| The host of the site | That someone opened it. Never a link, a key or a fund |
| The Zcash server | The IP address of whoever scans, and which transactions they ask for in full, so it can guess that these belong together. It never gets a key, amounts or memos |

## 4. Installation

Only needed to run your own copy. **Prerequisites:** Node.js 22.3 or newer, on Windows, macOS or Linux.

    git clone https://github.com/Restily/common-pot.git
    cd common-pot
    npm install

`npm install` also adds one value to a list inside `zcash.js` (`scripts/patch-sdk.mjs`): version 2.0.1 does not yet accept the protocol version that the testnet servers report.

## 5. Running the project

    npm run build
    npm run preview

Open http://localhost:8790. This serves the same files, with the same security headers, as the public site. No configuration is needed.

**Publishing.** The site is static. On Vercel, import the repository and deploy: `vercel.json` has the build command, the output folder and the headers.

**Coins to try it with.** Open a member's link, choose "No wallet? Pay with a test one", copy the address of the test wallet and paste it into the [testnet faucet](https://faucet.testnet.valargroup.dev) (0.125 TAZ a day). One test wallet can pay for every member of a fund you are trying out.

## 6. Testing

**Automated tests** of the fund rules, the links and the texts, with no network:

    npm test

Expected: `pass 21`, `fail 0`.

**Audit real funds in a minute, with no coins.** Three funds are on testnet. These commands rebuild their books from the chain, from nothing but the pass:

    npm run audit -- samples/honest.pass
    npm run audit -- samples/refunded.pass
    npm run audit -- samples/dishonest.pass

| Fund | What happened on testnet | Expected result |
| --- | --- | --- |
| `honest` | Three members paid, the goal was reached, and the organizer paid three expenses | Four checks `OK`, exit code 0 |
| `refunded` | Two members paid, the deadline passed, and one transaction returned the money | Four checks `OK`, 0 TAZ left |
| `dishonest` | The organizer took money with another wallet and gave no reason | `FAILED Every payment out has a reason`, exit code 1 |

The same three funds open in the browser from the home page, under "Look inside a real one". Reading one takes about 15 seconds.

**The whole flow by hand**

| Step | Expected result |
| --- | --- |
| Start a fund with a small goal, such as 0.006 TAZ, and at least two members | The organizer's page, with a notice to save the control link and a link for each member |
| Open a member's link and pay from a wallet, or with the test wallet | In about a minute the pot fills, and the payment is credited to that member |
| Reach the goal, then pay from the fund with a reason | The reason appears on every member's page |
| Try to pay more than the fund holds, to a transparent address, or twice in a row | The app refuses and says why |
| Open the control link in another browser | The same fund, rebuilt from the chain |
| Start a fund with a deadline a few minutes away, pay part of the goal and wait | "Give the money back", with a field for anyone who left no return address |

## 7. Project limitations

**Trust**

- **The organizer holds the money.** Zcash has no contract that could stop them from taking it. The app makes it visible, not impossible. Shared control with FROST is the next step.
- A reason is the organizer's word. The chain proves the payment and the memo, not that a bus was booked.
- The organizer could add their own money to reach the goal. It shows as a contribution, or as a payment from outside the group.
- The goal and the deadline are in the link, not on chain. Members should compare theirs: an organizer could hand out different ones.
- The audit checks how much was refunded and to which member's number, not to which address. The member sees in their own wallet that it arrived.
- Readers trust the site to serve the published code. The command-line audit checks a fund without the site.

**Privacy and keys**

- **The control link can spend the fund's money.** It stays in the browser's history and in this browser's storage, not encrypted, and nobody can restore a lost one. Use the app on testnet only.
- The viewing key cannot be taken back. That is why each fund has a wallet of its own.
- Members are numbers to each other. Whoever learns your number, which is at the end of your link, learns what you gave, and with two or three members it is easy to guess.

**Technical**

- Each visit scans the chain from the day the fund was made, so an old fund opens more slowly. The page shows the last known state meanwhile.
- The first visit downloads about 10 MB, because proofs are made in the browser.
- The site depends on one public server that browsers can reach.
- A payment counts after one confirmation, to keep the demo short. Real money should wait for more.
- The second payment waits until the first is in a block. This holds within one browser: an organizer who pays from two devices at once can send twice.
- The deadline is compared with the time of the block, not the moment of payment.
- Members are fixed when the fund is made. Testnet only, and not audited. Tested in Chrome on Windows.

## 8. Existing work and AI assistance

- **Made during Build Weekend:** everything in this repository, on 20 December 2026.
- **Reused:** the npm packages `@zcashlabs/zcash.js`, `@scure/bip39`, `@grpc/grpc-js`, `qrcode` and `vite`, and the fonts Golos Text and Sofia Sans Extra Condensed, under their own licenses. How to make `zcash.js` accept the server's protocol version was learned from another participant's project, [dauys-osi](https://github.com/Natalidae/dauys-osi) (MIT), whose use of the library also served as an example.
- **AI assistance:** the code, tests, texts and this README were written with Claude Code (Anthropic), which also ran the testnet checks.

## 9. Submitted version and demo

- **Repository:** https://github.com/Restily/common-pot
- **Version:** the commit given in the submission form.
- **Demo video:** the Telegram link given in the submission form.
- **Application URL:** given in the submission form.

## Where things are

    lib/fund.mjs      the rules, the links and the audit, with no network or keys
    lib/chain.mjs     everything that touches Zcash
    web/src/          the site: one file for each page, and the texts in English and Russian
    samples/          passes of three real testnet funds
    cli/audit.mjs     the audit from the command line
    test/             tests of the rules, the links and the texts
    vercel.json       how the site is built and which headers it is served with
