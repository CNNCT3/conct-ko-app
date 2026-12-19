# Setting up the CNNCT & KO app

About 30 minutes, once. You need three free accounts: **Supabase** (database and sign-in), **GitHub** (holds the code) and **Vercel** (puts the app on the web).

## 1. Create the database
1. Go to supabase.com, sign up, and click **New project**. Name it `cnnct-ko`, pick the **London** region, and save the database password somewhere safe.
2. When it's ready, open **SQL Editor**, click **New query**, paste in everything from `supabase/schema.sql`, and click **Run**. It should say "Success".

## 2. Set up the sign-in email
1. Open **Authentication → Emails → Templates** (or **Email Templates**).
2. In **Magic Link**, set the subject to `Your CNNCT & KO sign-in code` and replace the body with the contents of `supabase/templates/magic_link.html`. Save.
3. Do the same in **Confirm signup**, so brand-new people also get a code.
4. Recommended before you add staff: under **Authentication → Emails → SMTP settings**, connect your own email sender (Resend, Postmark or your email provider). Supabase's built-in sender only allows a handful of emails an hour.

## 3. Put the app online
1. Make sure the code is in your GitHub account (Claude can push it there once GitHub is connected).
2. Go to vercel.com, sign in with GitHub, click **Add New → Project**, and import the repository. Vercel detects **Vite** on its own.
3. Before deploying, open **Environment Variables** and add two values from Supabase **Project Settings → API keys**:
   - `VITE_SUPABASE_URL` = the Project URL
   - `VITE_SUPABASE_ANON_KEY` = the **Publishable** key (older projects call it the anon key). Never use the secret or service_role key here.
4. Click **Deploy**. You'll get an address like `cnnct-ko.vercel.app`. You can add your own domain later under **Settings → Domains**.
5. Back in Supabase, open **Authentication → URL Configuration** and set **Site URL** to that address. Add it under **Redirect URLs** too.

## 4. Sign in first, as CEO
Open the app and sign in with your own email **before anyone else does**. The first person to sign in becomes the CEO.

## 5. Add your team and landlords
1. Send them the app's address. They sign in with their email.
2. They appear on your **Team** page under "Waiting for access". Choose **Employee** or **Landlord**. For a landlord, also pick which landlord record is theirs, so they see only their properties.
3. Use **Preview the employee view** or a landlord's preview on the Team page to see exactly what they'll see.
4. To remove someone, set them to **No access**.

## 6. Install it on a phone
- **iPhone:** open the address in Safari, tap **Share → Add to Home Screen**.
- **Android:** open it in Chrome, tap the menu, then **Install app**.

## Not in this first version
- The AI assistant and Gmail drafts from the Claude version. They need a small server function holding an Anthropic API key; that's the next step.
- App Store and Google Play listings. The installed web app covers phones for now; store versions can be wrapped from this same code later.
