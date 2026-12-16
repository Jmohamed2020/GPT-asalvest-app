# ASALvest · Garissa feedlot

## Try it without an account

Import this repository in Vercel and click Deploy with the Supabase settings empty. Alternatively use Node.js 24, run `npm ci` and `npm run dev`, then open http://localhost:3000. Missing or blank Supabase URL, public key or server role key at build time starts the sandbox. Redeploy after changing settings. Existing browser edits are preserved. Choose Load Dummy Data to replace older samples.

Choose **ASALvest Admin Portal** to try five modules. Switch to **Member Read-Only View** at the top to open the first local member automatically. Sign out to test manual lookup. Use **0700000000** with tag **G-001** or PIN **4126** to see Abdi Hassan’s two animals. These are fictional records. Use sample details only.

- **Load Dummy Data** replaces edits with four members and six animals.
- **Clear All Data (Start Blank)** removes the current sandbox records and restores the default rates. The blank herd stays blank on reload. Both buttons ask first.
- This browser stores the sandbox at this site only. The buttons never clear Supabase. Old versions of the demo may have separate browser storage. Clear site data to remove all versions. No sandbox SMS or money is sent.

## Daily work

1. **Registration** — Enter the paper form or choose a returning owner. Use a unique Kenyan mobile number and member ID. Each batch has one breed and stay. Enter total value for each ear tag. The optional advance starts at 50% and can be lowered. A new member gets one four-digit PIN. Send it using the Member PIN template.
2. **Feedlot & care** — Open the daily schedule to preview changes. Click Apply rates to recalculate open stays. Choose an animal to enter daily feed, notes, verified weights and care checks. The vaccination labels are generic verification tasks. Follow your veterinarian’s actual schedule. Use Extra expense only for costs outside the daily allowance.
3. **Sale & settlement** — Enter total sale proceeds. Compare the payout before confirming. Recovered fees are separate business revenue and do not reduce the owner's payout again. Complete M-Pesa externally and enter its reference. Confirmation locks the animal and its cost breakdown.
4. **Reports** — Select a member for one statement covering all their animals. Use Print / PDF or Export CSV. The impact report uses the single category selected at intake. Keep exports private.
5. **Bulk SMS** — Select the status, length of stay and template. Review each row. There is one message per selected tag, so an owner may receive multiple texts. Deselect duplicates for PIN notices. Biweekly and monthly messages are sent manually. Check provider history before retrying interrupted batches.

## The numbers

All ten default rates start as individual costs. They total KSh 300 per animal per day, or KSh 27,000 for 90 days and KSh 36,000 for 120 days. Entry is day one. Charging stops at the selected duration, sale or death. A shared daily rate is divided across eligible animals present that day. A shared extra uses the active animals at the time of entry. Rounding cents go in registration order.

Projected exit weight adds 0.90 kg for each planned day. The starting expected sale price is KSh 238/kg. Estimates include the full stay plus recorded extras. Sale calculations use accrued costs. Positive profit pays 70% to the owner and the balance to ASALvest. At zero profit or loss both shares are zero. Cash due equals entry value less advance plus owner share. The comparison adds the advance back to show the complete amount received. Deaths require manual review. Business reports include accrued schedule costs including the reserve. They are management estimates.

## Connect a real project

1. Create a [Supabase project](https://supabase.com/dashboard). In SQL Editor run [001_init.sql](supabase/migrations/001_init.sql) once, then [002_feedlot.sql](supabase/migrations/002_feedlot.sql) once. Skip the old seed file. A new live herd starts blank.
2. **Upgrading an existing installation** — Back up the database first. If 001 is already installed, run only 002. This retires cooperative access and preserves the legacy tables separately. Existing records do not appear in the new workspace automatically. Reconcile legacy records before switching live operations, including the new category, advance limit and stay duration. Do not use the sandbox to transfer real records.
3. In Authentication, enable email/password, disable public sign-ups and create a confirmed admin user under Users. In SQL Editor replace the email below and run this for the new administrator.

```sql
insert into public.profiles(id,role)
select id,'asalvest_admin' from auth.users where lower(email)=lower('admin@example.com');
```

4. In Vercel open the project settings and add the following environment variables, then redeploy.

| Variable | Where to find it |
|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Supabase project URL |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Publishable or legacy anon key |
| SUPABASE_SERVICE_ROLE_KEY | Server-only service role key for member lookup. Never put it in a public variable, source code or chat. |

5. Sign in at the home page. Confirm the sandbox controls are gone. Register a test owner in a separate trial project. Check /member with that owner's phone plus tag or PIN. No Supabase account is needed for members. The lookup allows eight attempts per phone per ten minutes. Phone and visible ear tags are weak proof of identity. PINs and message logs are accessible to administrators. Restrict administrator access and assess whether phone verification is needed before storing sensitive details.
6. Leave Africa’s Talking settings blank for preview. For live delivery set AFRICASTALKING_USERNAME, AFRICASTALKING_API_KEY and AFRICASTALKING_SENDER_ID in Vercel and redeploy. Test with an opted-in number. Live texts may incur charges. Sent means accepted by the provider.
7. Add asalvest.co.ke in Vercel Domains, follow its DNS instructions and update the Supabase Site URL. Turn on backups and check access before going live.

## Engineering

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Tests use local PostgreSQL through PGlite. The pilot uses a single versioned JSON document protected by administrator policies. Concurrent writes to stale versions are rejected. Reload to see the latest data. Review storage and request sizes before scaling.

[Original workbook](docs/ASALvest_Cycle_Tracker.xlsx) · [Engineering guide](AGENTS.md)
