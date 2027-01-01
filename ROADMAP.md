# Non Negotiables: what's next

## Email at scale (before promoting widely)
Supabase's built-in email sender only sends a few emails per hour. Plan:
1. Resend account (free: 3,000 emails/month, 100/day; Pro $20/month for 50,000).
2. Verify nonnegotiablesapp.com in Resend: add its DNS records (DKIM + a "send" subdomain, so the hello@ forwarding keeps working).
3. Supabase > Authentication > Emails > SMTP: smtp.resend.com, port 465, user "resend", password = Resend API key (typed only into Supabase), sender hello@nonnegotiablesapp.com, name "Non Negotiables".
4. Supabase > Authentication > Rate limits: raise emails per hour.
5. Branded email templates (confirm, reset password, magic link), then turn "Confirm email" back on.
6. Send a test sign-up and password reset; check they don't land in spam.

## Waiting on Apple / Google approval
- [ ] Apple Developer: switch enrollment to Organization, then pay $99
- [ ] Google Play Console: Organization account ($25)
- [ ] Rebuild the iPhone and Android apps with everything since the last build, then create store listings and submit

## Build with the iPhone / Android rebuild
- Steps from Apple Health / Health Connect: fill the Today steps card automatically (read today's step count on open and every hour), keep manual entry as a backup. Send to sync_steps like manual entries.
- [ ] **MyFitnessPal food sync (through Apple Health / Health Connect)**
  - Settings question: "Where do you log your food?" → This app (photos) or MyFitnessPal
  - MyFitnessPal: read daily calories, protein, carbs and fat from Apple Health / Health Connect;
    show "From MyFitnessPal: …" on the Food card; calorie and protein goals check off on Today
  - Use only the chosen source, so meals logged in both apps aren't counted twice
  - Optional: write photo-logged food into Apple Health (needs write permission + Info.plist text)
  - Short in-app how-to for turning on MyFitnessPal's sharing with Apple Health
  - Check whether MyFitnessPal shares food with free accounts or only Premium
- [ ] Android Health Connect for the existing habits (workouts, water, meditation, weigh-ins)
- [ ] In-app purchase prep (Apple may require it for the membership)

## Offered, not started
- [ ] In-app reminder a day or two before the 7-day trial ends
- [ ] Simpler app: 5 tabs instead of 7, and an "Easy view" with bigger text
- [ ] Referrals (January), team and gym leaderboards (February)
