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

1. The organizer sets a goal, a deadline and the members. The app makes a new Zcash wallet for this fund and gives each member an address of their own.
2. Each member gets a link with the fund's **viewing key** in it. They pay by QR code from a Zcash testnet wallet.
3. When the goal is reached, the organizer can pay from the fund. Each payment needs a reason, which goes into its encrypted memo.
4. If the deadline passes without reaching the goal, one button returns the contributions.
5. At any time, a member can rebuild the books from the Zcash chain on their own computer, with the viewing key and nothing from the organizer.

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
| Encrypted memos | Keep the reason of an expense inside the payment itself |
| ZIP-321 payment links | The QR code a member pays |

**Tools.** [`@zcashlabs/zcash.js`](https://www.npmjs.com/package/@zcashlabs/zcash.js) 2.0.1 for wallets, proofs and scanning, through the public server `testnet.zec.rocks`.

**What Zcash guarantees.** Outsiders cannot read the amounts, memos or parties of these payments. The viewing key cannot spend. A payment, once in a block, cannot be edited.

**What the app enforces.** The goal, the deadline, the required reason and the refund rules. An organizer who takes the recovery phrase to another wallet can break them, and the audit then shows it.

**Who sees what**

| Who | What they see |
| --- | --- |
| Outsiders | That some shielded transactions happened, and their network fees |
| Members | All amounts, reasons, recipients' addresses and the balance. Members are numbers, not names |
| The organizer | All of that, and which member gave what |
| The Zcash server | The IP address of whoever scans, and which transactions they ask for in full, so it can guess that these belong together. It never gets a key, amounts or memos |

## 4. Installation

**Prerequisites:** Node.js 22.3 or newer, on Windows, macOS or Linux. Nothing else.

    git clone https://github.com/Restily/common-pot.git
    cd common-pot
    npm install

`npm install` also adds one value to a list inside `zcash.js` (`scripts/patch-sdk.mjs`): version 2.0.1 does not yet accept the protocol version that `testnet.zec.rocks` reports.

## 5. Running the project

    npm start

Open http://localhost:8790. No configuration is needed. `PORT`, `COMMON_POT_DATA` (where funds are stored) and `ZCASH_LIGHTWALLETD` (another server) can be set as environment variables.

**With demo members.** Three testnet wallets on your computer play the members and pay with a button:

    npm run demo:coins
    npm run demo

The first command shows an address to paste into the [testnet faucet](https://faucet.testnet.valargroup.dev) (0.125 TAZ a day), waits for the coins and shares them out. It is needed once.

## 6. Testing

**Automated tests** of the fund rules, with no network:

    npm test

Expected: `pass 16`, `fail 0`.

**Audit real funds in a minute, with no coins.** Three funds are on testnet. These commands rebuild their books from the chain, from nothing but the pass:

    npm run audit -- samples/honest.pass
    npm run audit -- samples/refunded.pass
    npm run audit -- samples/dishonest.pass

| Fund | What happened on testnet | Expected result |
| --- | --- | --- |
| `honest` | Three members paid, the goal was reached, and the organizer paid three expenses | Four checks `OK`, exit code 0 |
| `refunded` | Two members paid, the deadline passed, and one transaction returned the money | Four checks `OK`, 0 TAZ left |
| `dishonest` | The organizer took money with another wallet and gave no reason | `FAILED Every payment out has a reason`, exit code 1 |

The same passes open in the app: paste one under "I am a member".

**The whole flow by hand**

| Step | Expected result |
| --- | --- |
| Create a fund with a small goal and at least two members | The organizer's page, with a link for each member |
| Open a member's link and pay the QR code from a testnet wallet that supports Ironwood addresses, or use `npm run demo` | In about a minute the pot fills, and the payment is credited to that member |
| Reach the goal, then pay from the fund with a reason | The reason appears on every member's page |
| Try to pay before the goal, or with no reason | The app refuses |
| Create a fund with a deadline a few minutes away, pay part of the goal and wait | "Goal missed", and a button that refunds everyone |

## 7. Project limitations

**Trust**

- **The organizer holds the money.** Zcash has no contract that could stop them from taking it. The app makes it visible, not impossible. Shared control with FROST is the next step.
- A reason is the organizer's word. The chain proves the payment and the memo, not that a bus was booked.
- The organizer could add their own money to reach the goal. It shows as a contribution, or as a payment to another address of the fund.
- The goal and the deadline are in the pass, not on chain. Members should compare theirs: an organizer could hand out different ones.
- Refunds go to the address each member gave the organizer. The audit checks the amount and the member's number; the member sees in their own wallet that it arrived.

**Privacy**

- The viewing key cannot be taken back. That is why each fund has a wallet of its own.
- With two or three members it is easy to guess who gave what.
- The fund's recovery phrase is stored on the organizer's computer, **not encrypted**. Use the app on testnet only.

**Technical**

- The app listens on this computer only. A member opens their link in a copy of Common Pot running on their own computer, which is what makes the check independent of the organizer.
- A payment counts after one confirmation, to keep the demo short. Real money should wait for more.
- The deadline is compared with the time of the block, not the moment of payment.
- Members are fixed when the fund is created. Testnet only, and not audited.

## 8. Existing work and AI assistance

- **Made during Build Weekend:** everything in this repository, on 20 December 2026.
- **Reused:** the npm packages `@zcashlabs/zcash.js`, `@scure/bip39`, `@grpc/grpc-js` and `qrcode`, under their own licenses. How to make `zcash.js` accept the server's protocol version was learned from another participant's project, [dauys-osi](https://github.com/Natalidae/dauys-osi) (MIT), whose use of the library also served as an example.
- **AI assistance:** the code, tests, texts and this README were written with Claude Code (Anthropic), which also ran the testnet checks.

## 9. Submitted version and demo

- **Repository:** https://github.com/Restily/common-pot
- **Version:** the commit given in the submission form.
- **Demo video:** the Telegram link given in the submission form.
- **Application URL:** not applicable, because the app can spend the fund's money and so runs on the organizer's own computer.

## Where things are

    lib/fund.mjs      the rules and the audit, with no network or keys
    lib/chain.mjs     everything that touches Zcash
    server/           the local web server and the stored funds
    samples/          passes of three real testnet funds
    cli/audit.mjs     the audit from the command line
    public/           the pages, in English and Russian
    test/             tests of the rules
