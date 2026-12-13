# ASALvest

Manage livestock intake, growth and member settlements at asalvest.co.ke. Everyone starts at the same sign-in page. The account determines which portal opens.

## Try the interactive demo first

Leave either public Supabase setting blank and run npm ci followed by npm run dev, or deploy to Vercel without those settings. Open the home page and choose either demo button. The banner switches roles or restores all six pilot animals with **Reset demo**. Try adding a Day 84 weight for G-001, reviewing the G-002 settlement and logging a WhatsApp preview.

Use fictional details only. Demo records live in local storage for this browser and site. Both demo roles share the same sample data. No sign-in, external messages, payments or database writes occur. Photos use browser storage space. Clearing site data erases your changes. To switch to real accounts, configure both public Supabase values and rebuild. Demo entries never migrate to Supabase.

## 1. Set up a trial in Supabase

1. Create a new project at [Supabase](https://supabase.com/dashboard). Keep its database password private. Start with a separate project for testing.
2. Open **SQL Editor → New query**. Open [001_init.sql](supabase/migrations/001_init.sql) in GitHub, copy the entire file, paste into the editor and click **Run** once. This creates the tables and access rules.
3. In a second query, run [seed.sql](supabase/seed.sql) the same way. This adds two sample cooperatives and G-001. Keep messaging credentials blank for this trial. Never contact sample numbers.
4. Under **Authentication → Providers**, enable email and password and turn off public sign-ups. In **Authentication → Users**, choose **Add user → Create new user** twice. Use two different email addresses you control and strong, different passwords. Select auto-confirm for your own test accounts.
5. In SQL Editor, replace both example email addresses below with your test emails. Run the whole block. The final result should show each email once with its role.

```sql
insert into public.profiles(id,role)
select id,'asalvest_admin' from auth.users where lower(email)=lower('admin@example.com');

insert into public.profiles(id,role,cooperative_id)
select u.id,'cooperative_user',c.id from auth.users u cross join public.cooperatives c
where lower(u.email)=lower('coop@example.com') and c.name='Garissa Coop A';

select u.email,p.role,c.name from public.profiles p
join auth.users u on u.id=p.id left join public.cooperatives c on c.id=p.cooperative_id;
```

A login without a profile cannot enter a portal. To add another cooperative user, create their account and run only the second insert with their email and exact cooperative name. Reserve the admin role for trusted ASALvest staff.

## 2. Put the trial online

1. In Supabase, open **Connect** and copy the project URL and publishable key (or legacy anon key). Never use a secret or service role key.
2. In [Vercel](https://vercel.com/new), import **Jmohamed2020/GPT-asalvest-app**. Leave the Next.js defaults. Under **Environment Variables**, add these two values.

| Name | Value |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Project URL beginning with https |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Publishable key or anon key |

3. Click **Deploy**. Open the resulting address. Set **Authentication → URL Configuration → Site URL** in Supabase to that address.
4. Sign in with the admin email. The address should end in /admin. Check **Animal register → G-001** for Abdi Hassan and 328 kg. Open **Messages** and log a sandbox preview.
5. Sign out and use the cooperative email. The address should end in /coop. Confirm you can print G-001’s statement and cannot open /admin. Test another account assigned to Garissa Coop B. Its animal list should be empty.
6. For real use, repeat the database setup in a fresh project without the sample data. Create the admin first, then add cooperatives and cycles in **Cycle settings** before creating cooperative profiles. Replace both Vercel values and redeploy. Set up database backups and keep test and real accounts separate.
7. When ready, add **asalvest.co.ke** in **Vercel → Project → Settings → Domains** and enter the exact records Vercel displays at your domain provider. Update the Supabase Site URL to https://asalvest.co.ke. Keep email records intact.

## Daily operation

- Register a new member and animal together, or select an existing member. Enter any partial or full advance actually paid. Photos up to 1 MB are stored with the protected animal record.
- Select a tag to record weights, treatment or insurance. Weighing days count from entry. Average daily gain uses the last measured interval from entry. The herd average includes animals with an elapsed measurement. Record a death once. Use an Insurance entry for later claim updates.
- Enter every expense once in **Cycle costs**, including veterinary charges. Costs on the health record are notes for case history and do not feed the ledger. Record service or input margins separately in the recovery form. The profit and loss report uses sale, expense and recovery dates.
- Finish cost entries and registration before settling. The cost per animal is the total cycle ledger divided by all registered animals, including deaths. A sale locks the allocation at that moment. Future entries do not change it. Individual category amounts may differ from the total by a cent due to rounding.
- Enter the **total sale amount** in KSh. For example, a KSh 53,000 sale less KSh 42,000 entry value and KSh 1,000 costs earns KSh 10,000. The member earns KSh 7,000 and ASALvest earns KSh 3,000. With a KSh 5,000 advance, the member receives KSh 44,000. At breakeven or a loss both shares are zero. The unpaid entry balance is still due.
- Verify the preview before confirming. Send money through M-Pesa separately. Mark paid with the real reference only after payment. Paid records are locked.
- The dashboard values active animals at their latest weight times expected live price. The mortality alert starts above 2%. The provision is a planning assumption. Insurance claims are tracked separately. Cash deployed includes open-cycle advances and costs. Reports can be saved using **Print → Save as PDF** or exported as CSV. Protect exports containing member details.

## Messages

Leave provider settings empty to preview and log without sending. For live use, configure only in Vercel's server environment and redeploy. Use your own opted-in numbers first. Live sends can cost money.

- Africa’s Talking requires AFRICASTALKING_USERNAME, AFRICASTALKING_API_KEY and an approved AFRICASTALKING_SENDER_ID.
- WhatsApp requires WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID. WHATSAPP_GRAPH_VERSION defaults to v24.0. Messages use free-form text within an open customer service window. Outside that window Meta requires a separately approved template and template integration.
- Review each row. There is one message per animal, so a member can receive multiple messages. Payout messages require a paid sale dated today in Kenya. Sent means provider acceptance. Check delivery with the provider. If interrupted, check logs and provider history before retrying.

## Local checks

Use Node.js 24. Run npm ci, copy .env.example to .env.local, fill in the two Supabase values and run npm run dev. Open http://localhost:3000. Run npm run typecheck, npm run lint, npm test and npm run build. Tests use local PostgreSQL through PGlite with simulated Supabase identities.

[Reference workbook](docs/ASALvest_Cycle_Tracker.xlsx) · [Engineering guide](AGENTS.md)
