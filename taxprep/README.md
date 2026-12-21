# Doing a private hire driver's Self Assessment — working guide

Written for the 2025/26 return (year ended 5 April 2026), **due 31 January 2027**.

---

## The timing problem, first

Today is 21 December 2026. You have about **six weeks**, and that includes Christmas and HMRC's busiest fortnight of the year.

| Date | What happens |
| --- | --- |
| **31 Jan 2027** | Return must be filed online **and** the tax paid. Both, same day. |
| 1 Feb 2027 | £100 penalty, even if no tax is owed, even if it's one day late. |
| 1 Mar 2027 | 5% surcharge on tax still unpaid. |
| 1 May 2027 | £10/day penalties start, up to £900. |

Interest runs on late tax from 1 February regardless of penalties, and HMRC's rate is well above base.

**Start with the Government Gateway login.** It is the most common thing to be missing and the slowest to fix — a reset can involve a code posted to his address. Everything else can be reconstructed quickly; this one can cost you a week.

---

## Step 1 — Confirm he's actually registered

If he has filed before, he has a UTR and you're fine.

If 2025/26 was his **first** year driving, he should have registered by 5 October 2026. That's passed. Register now anyway (search "register for Self Assessment" on GOV.UK, form SA1 or the online route). The UTR takes up to 10 working days by post and he cannot file without it — so this is genuinely urgent, not a formality.

There is a failure-to-notify penalty in principle, but HMRC normally doesn't charge it where the tax is paid in full by 31 January. Get it paid and it's usually a non-event.

## Step 2 — Get the Uber tax summaries

Driver app → Account → Tax info → Tax summaries. All twelve months, April 2025 through March 2026.

These are the heart of the job. Each one shows gross fares, tips, incentives, Uber's service fee, booking fees and tolls.

**The one thing to get right:** turnover is the **gross** fare plus tips and incentives — not what hit his bank. Uber's service fee comes off afterwards as an expense.

It feels like it shouldn't matter, because the profit is identical either way:

```
Gross method:   £42,000 turnover − £10,500 Uber fees − £9,000 costs = £22,500
Net method:     £31,500 turnover −       £0         − £9,000 costs = £22,500
```

Same profit, but the net version understates turnover by £10,500. That matters because turnover is what drives the **VAT threshold** (£90,000) and the **Making Tax Digital threshold** (see below). Report it net and you can tell him he's comfortably under a threshold he has actually crossed.

Always file gross.

## Step 3 — Mileage, and the rate that just changed

Two ways to claim vehicle costs. Pick one, compare both first.

**Flat rate (simplified expenses)** — for 2025/26: **45p** per business mile for the first 10,000 miles, **25p** after. Covers fuel, insurance, servicing, repairs, road tax, MOT and depreciation. Simple, and for most full-time drivers it wins.

**Actual costs** — add up real running costs and claim the business percentage, plus capital allowances if he owns the car. More work, more records, but better for an expensive or heavily depreciating vehicle, and the only route if he wants capital allowances.

> **Watch the year.** The 45p rate rose to **55p from 6 April 2026** — the first increase since 2011. That does **not** apply to the return you're filing now. It does apply to the year he's driving through right now, so tell him to keep logging miles: at 25,000 business miles a year the change is worth about £1,000 of extra deduction.

**The trap:** once you claim the flat rate for a vehicle, you must keep using it for that vehicle for as long as he has it. You cannot switch to actual costs next year because it suits better, and you cannot claim capital allowances on a car you've claimed mileage on. Check what he did last year before choosing — if he's already on one method, you're locked in.

Parking and tolls are claimed **on top** under either method. Fines never are.

## Step 4 — Check Making Tax Digital

This is the thing most likely to be quietly wrong, and it isn't about the return you're filing.

MTD for Income Tax went live on **6 April 2026** for sole traders with qualifying income over **£50,000**, based on the 2024/25 return. Those affected must keep digital records and file **quarterly updates** — deadlines were 7 Aug 2026, 7 Nov 2026, with 7 Feb and 7 May 2027 still to come.

So: **if his 2024/25 turnover was over £50,000, he has already missed two quarterly deadlines.** There are no penalty points in the first year, which is a real mercy, but he needs to be signed up and using compatible software now.

If his 2025/26 turnover is over **£30,000**, he's in scope from April 2027. Over £20,000, from April 2028. Nearly every full-time driver lands in one of these bands eventually — worth telling him which one and when.

## Step 5 — Run the numbers

Open `uber-self-assessment-workbook.xlsx`. Fill in the yellow cells only, in this order: Income → Vehicle → Expenses. The tax computation and the SA103 mapping fill themselves.

Two built-in checks worth actually looking at:

- **Income sheet, reconciliation column.** Should be zero for every month. If it isn't, a figure has been typed wrong or a month's tolls are missing.
- **SA103 sheet, cross-check row.** Must be zero. Anything else means an expense has been double-counted or dropped between sheets.

## Step 6 — Warn him about the January number

The bill is rarely just the tax for the year.

If he owes more than £1,000 and less than 80% was collected at source, he also pays the **first payment on account** for 2026/27 on the same day — half the year's liability, on account of a year that isn't finished. Then another half on 31 July.

So a first-timer owing £2,500 gets a January bill of **£3,750**, not £2,500. This blindsides people every year. Tell him the number in early January, not on the 30th.

(He can apply to reduce payments on account if he genuinely expects to earn less — but if he reduces them too far, HMRC charges interest on the shortfall.)

## Step 7 — He approves, then you file

The return is his legal declaration. Send him the computation, let him read it, get him to confirm he's happy. Then file.

Keep the records for **five years after the 31 January deadline** — so this return's paperwork is kept until 31 January 2032.

---

## Quick reference — 2025/26

| | |
| --- | --- |
| Personal allowance | £12,570 |
| Basic rate | 20% on the first £37,700 of taxable income |
| Higher rate | 40% above that, to £125,140 |
| Class 4 NI | 6% on profits £12,570–£50,270, then 2% |
| Class 2 NI | Not compulsory. Profits ≥ £6,725 earn the NI credit free |
| Mileage | 45p first 10,000 miles, 25p after *(55p/25p from 6 April 2026)* |
| Trading allowance | £1,000 — ignore it, his expenses will far exceed it |
| VAT registration | £90,000 rolling 12-month turnover |

> **Class 2 is worth a sentence to him.** If profits came in under £6,725, Class 2 is voluntary — but paying it (a few pounds a week) buys a qualifying year towards his State Pension. For an older driver with gaps in his record, that is often the single most valuable thing on the return.

---

## Doing this for other people

Helping your dad needs no permission from anyone. He's responsible for his own return; you're helping him complete it. If you want to deal with HMRC directly on his behalf, he can authorise you from his own HMRC online account, or by form 64-8.

**The moment you charge someone who isn't family, the rules change.** Providing accountancy or tax services by way of business makes you an *accountancy service provider* under the Money Laundering Regulations 2017. You must be supervised for anti-money laundering purposes — either by a professional body (AAT, ATT, ACCA, ICAEW) or by registering directly with HMRC — **before** you start trading. Trading unsupervised is a criminal offence, not a paperwork slip.

Registering with HMRC means an annual fee per premises, an approval check on you personally, an annual declaration, and keeping written risk assessments and client due diligence records. It is very manageable for a one-person operation, but it has to be done first, and the current fees are on GOV.UK.

Two other things worth lining up before you take a penny:

- **Professional indemnity insurance.** If you get a client's return wrong, you want cover. Not legally mandatory for the unqualified, but going without is a bad gamble.
- **An agent services account** with HMRC, so you can file for clients properly rather than logging in as them. Logging in as a client using their credentials is specifically against HMRC's terms.

The qualification route worth knowing about is **AAT** or **ATT** — both are achievable part-time, both give you professional-body AML supervision as a member, and both give you something to put in front of a cautious client. Neither is required to do the work, but they shorten every conversation about whether you're credible.

---

## Sources

Figures checked against GOV.UK in December 2026. Rates change; verify before filing.

- [Self-employed National Insurance rates](https://www.gov.uk/self-employed-national-insurance-rates)
- [Simplified expenses if you're self-employed: vehicles](https://www.gov.uk/simpler-income-tax-simplified-expenses/vehicles)
- [Increasing mileage rates (45p to 55p from April 2026)](https://www.gov.uk/government/publications/increase-to-approved-mileage-allowance-payments-amaps-and-self-employed-simplified-mileage-rates/increasing-mileage-rates)
- [Making Tax Digital for Income Tax: step by step](https://www.gov.uk/government/collections/making-tax-digital-for-income-tax-for-businesses-step-by-step)
- [Making Tax Digital for Income Tax for sole traders and landlords](https://www.gov.uk/government/publications/extension-of-making-tax-digital-for-income-tax-self-assessment-to-sole-traders-and-landlords/making-tax-digital-for-income-tax-self-assessment-for-sole-traders-and-landlords)
- [Money laundering supervision for accountancy service providers](https://www.gov.uk/guidance/money-laundering-regulations-accountancy-service-provider-registration)
- [Register or update your money laundering supervision with HMRC](https://www.gov.uk/guidance/register-or-renew-your-money-laundering-supervision-with-hmrc)

**This is a working guide for preparing a straightforward driver's return, not tax advice.** Anything unusual — a mid-year change of vehicle, a second trade, losses carried back, residency questions, income near £100,000 — is worth an hour of a qualified accountant's time.
