# Nail studio · Owner guide

One person can run the website, designer, prices, requests, calendar, rewards, reviews and reports from the owner dashboard. Start with **Studio guide**. Each step opens the corresponding screen. **Ange La** is the starter name. You can replace it in Settings.

## Live website

The [salon](https://ange-la-nail.vercel.app/), [owner dashboard](https://ange-la-nail.vercel.app/admin), [Steward’s form](https://ange-la-nail.vercel.app/steward) and [Steward dashboard](https://ange-la-nail.vercel.app/admin?tab=web) run from the `ange-la-nail/` folder of `ashworfidel/projects`. Run studio commands inside that folder. See the [hosting checklist](HOSTING.md).

If the salon address fails to load on a client’s connection, share the [backup address](https://angelanailstudio.vercel.app/). It opens the same salon and appointment calendar directly. Each address has its own browser sign-in. Use the original private link for an existing booking or review. When both addresses fail on mobile data, compare with Wi-Fi.

Online and Mac data are separate. Enter your public contacts on the **online dashboard**. Salon details belong in [Settings](https://ange-la-nail.vercel.app/admin?tab=settings). Steward’s WhatsApp number, public email and Facebook page belong in [Steward’s contact icons](https://ange-la-nail.vercel.app/admin?tab=web&view=contacts). Each icon appears only after you save the corresponding detail. A configured phone number is public through its link.

## Quick links on this Mac

After you open **Start Studio.command**, use these links.

- [Salon footer](http://127.0.0.1:4173/#footer) · **Studio by appointment** and **Home visits available** open the calendar flow with the visit type selected. Each option follows the availability settings.
- [Salon contacts](http://127.0.0.1:4173/admin?tab=settings) · In **Contact & social links**, enter a WhatsApp number and paste a full Facebook page link. You can also add Instagram and email. Try the preview, then choose **Save settings**.
- [Steward dashboard and contacts](http://127.0.0.1:4173/admin?tab=web) · Select **Contact icons**, enter the public details and choose **Save contact icons**. New requests appear in **Enquiries**.
- [Steward’s form](http://127.0.0.1:4173/steward#steward-brief) · No account is needed to send an enquiry.

A blank contact field hides its icon. For a Liberian number you can enter the local number starting with 0 or include +231. Links to WhatsApp open a chat. The person using it chooses when to send the message.

## Open the studio

1. If using the ZIP, extract the whole **nail-studio** folder. Keep that folder together and work from the same copy each time.
2. On a Mac, double-click **Start Studio.command**. Leave its Terminal window open while using the website. To stop, press **Control+C** in Terminal. On other systems, or if macOS does not launch the file, open a terminal in the folder and run `npm start`.
3. Open the [website](http://127.0.0.1:4173/) or [owner dashboard](http://127.0.0.1:4173/admin). **Studio login** is also in the website footer.
4. The first start creates a private password in `.studio-data/FIRST-LOGIN.txt`. The Mac launcher opens the file for you. Press **Command+Shift+.** in Finder to reveal hidden folders if needed. Enter the password, link your authenticator as described below, then go to **Settings → Account security → Change password**. Choose a unique password of at least 12 characters. Changing it removes the initial password file and ends other sessions.

Use [Node.js](https://nodejs.org/) 24 for the project. The local launcher also accepts newer Node versions. The local experience uses built-in SQLite and includes the authenticator and QR libraries. It needs no package installation. The hosted server uses a separately installed PostgreSQL driver. The local links above work on this computer while the server is running. If the links stop responding, run **Start Studio.command** again. For a shared calendar on multiple phones, see [Public hosting](#public-hosting).

**Quick demonstration** · Open [index.html](index.html) directly to try a separate copy in one browser. The preview dashboard opens without a password and uses browser storage. Use fictional details only. Changes and bookings stay separate from the studio database. Use the full server for accounts, owner verification, private photos, quotes, rewards and insights. Uploading just this HTML file to a host will leave each visitor with a separate demo.

## Steward’s website enquiries

Select **Talk to Steward** in the salon footer or open [Steward’s page](http://127.0.0.1:4173/steward). The page uses the banner “Show your idea to the world.” Visitors can explore the salon example and request a booking website, business website, shop, portfolio or other project.

Use the [live Steward dashboard](https://ange-la-nail.vercel.app/admin?tab=web) with your studio owner password and authenticator. The salon and Steward share one owner login. Anyone with that login can see client information in both workspaces. Select **Salon dashboard** to return to bookings.

1. Open **Contact icons**. Enter Steward’s own WhatsApp number, public email and optional Facebook page. Choose **Save contact icons** and then **View page**. WhatsApp and email appear beside **Tell me about your idea** when configured. Clear a field and save to hide its icon.
2. **Send enquiry** saves a brief and shows the visitor a reference. No account is needed. Visitors can send a copy on WhatsApp. Direct contact icons open the selected app. For enquiries that start outside the site, choose **Add enquiry** and select the source.
3. **Overview** highlights new enquiries, unanswered replies, follow-ups due and projects won. Open **Enquiries** to search a name, number, reference, message or note. You can filter by status, website type and source.
4. In **Reply**, choose a suggested message or write your own. **Create link** adds a private one-use response link to the draft. It lasts up to 14 days or until the enquiry expires. Only share it with that client. Replacing or disabling the link stops the old one working. The link accepts a reply and gives no access to the brief or notes.
5. Choose **Reply on WhatsApp**, check the account and tap **Send** in WhatsApp. Back in Steward, check the draft matches what you sent, then select **Mark contacted** or **Log sent reply**. Messages sent through WhatsApp do not sync automatically. Use **Log update** for a client response, a sent message or a private note. Replies submitted through a link appear automatically. Open **History** to see updates.
6. In **Plan**, change the stage, enter a USD or LRD quote, set a next step and choose a reminder date. Select **Save plan**. Reminders appear on **Follow-ups** and **Overview**. Won and closed projects clear reminders and outstanding links. **Archive** also disables links. Use the **Archived** filter and **Restore enquiry** to bring a record back.
7. **Insights** groups enquiries by the date they arrived. It shows project requests, client responses, time to first logged contact, win rate and quoted value for won projects by currency. A quote does not establish that payment was received.

**Message times** · In [Steward’s enquiries](https://ange-la-nail.vercel.app/admin?tab=web&view=inbox) and [salon requests](https://ange-la-nail.vercel.app/admin?tab=requests), **Received** shows when the site first received the message. **Client replied** shows the latest incoming reply. Open the conversation or **History** for each message’s time down to the second. The time zone follows salon settings. **Logged** means when you entered a conversation from WhatsApp or another outside channel. Your own notes and edits leave these times unchanged.

Enquiries and their conversations stay visible for 180 days from the original submission. New submissions clear expired entries. Private backups may contain older copies.

## Steward’s projects

1. Mark an enquiry **Won** in **Plan**, then open [Projects](https://ange-la-nail.vercel.app/admin?tab=web&view=projects) and select the client. Returning to Won keeps the same project.
2. Choose **Set agreed price**. Enter the final fee in USD or LRD and an optional target delivery date. A quote stays separate. For practice, select **Test project** before the first payment to keep the figures out of client totals.
3. After receiving money, select **Record payment**. Enter the amount, date and method. A receipt reference helps catch duplicates. The balance updates after each save. **Void** corrects mistakes and keeps the original entry and reason. These controls only record money. They never charge a client or issue a refund.
4. Complete each step from planning through delivery. Save feedback in a progress note. If work needs another pass, reopen the last step. Confirm delivery when you hand over the website. Any unpaid balance remains visible until you record the final payment.

Projects, names, business details, notes and payment records stay available to the owner after an enquiry is archived or expires. The project does not copy the original chat, phone number or brief. Keep credentials and financial account details out of notes.

## Signing in for the first time

**Owner** · Open **Studio login**. For your first online sign-in use the initial hosted password in the private setup file on the original Mac. If you have already paired the authenticator, use your current password and the code for the live site.

1. Open **Google Authenticator**, Microsoft Authenticator or another app that supports time-based codes. Add an account and scan the QR code shown on the website. If you are using one phone, choose **Set up on this phone** to copy the key and enter it into your authenticator app as a time-based account.
2. Type, paste or autofill the six digits from the app. Verification starts automatically. If needed, choose **Verify and continue**. On first setup your backup codes appear after verification. Each code works once. If it has just been accepted, wait for fresh digits before signing in again. Turn on automatic time on your phone if the codes fail.
3. Save the eight one-use backup codes somewhere private, separately from your password and phone. The codes appear once. Never share a screenshot of a setup key, code or password.
4. To replace a phone or refresh your backup codes, sign out, enter your password and select **Link a new phone** at verification. Use your current app or **Use a backup code**. Complete setup on the new phone, save the new codes and remove the old authenticator entry after checking the new one.

**Customers** · Sign up with a name, email and password only when you want your details, designs or visits saved across devices. Returning customers use email and password. The email is a sign-in name. The site does not verify it or import past visits by matching contact details. Guest bookings, private custom requests and reviews do not require an account.

**Forgotten password** · Customers can choose **My account → Profile → Create recovery key** and keep their key somewhere private. **Forgot password?** takes the email, key and new password. An unused backup code from an older account also works. Resetting signs out existing sessions and consumes all previous recovery keys. Without a saved recovery key or backup code, a customer cannot recover the account by email or phone alone. For local owner recovery, see [Private data and backups](#private-data-and-backups).

**Guest quote** · On a look, choose **Request a custom version**. Leave a name and WhatsApp number, send the request and choose **Copy private link**. Only share the link with people you trust. Anyone with it can view the thread, reply and book an offered quote. Use **Check for replies** or reopen the link. After booking keep the separate confirmation link for reviews.

## Try the studio locally

1. In the dashboard, open **Settings** and save a site name. Under **Services & prices**, give **Custom nail art** a price. Reload the website in another tab to check both changes.
2. Search for **red French tips**. Open the full set, check the detail, then choose **Book this look**. Select a time and use fictional contact information with a country code.
3. Copy the private booking link from the confirmation. Return to the owner dashboard and open the booking to see the requested look. Try rescheduling it.
4. For this test, mark the fictional visit complete. Open the client link in the other tab, rate the visit and submit a review. Choose **Reviews → Publish** to check it on the homepage, then **Unpublish** to hide the test.
5. Download a Story from **Gallery → Share**. There is no need to post it while testing.

## Test a custom request and reward

1. In **Services & prices**, set the price of Custom nail art. In **Designer & rewards**, enable one reward after one visit for a quick test. Add a charge to Chrome and save. Restore the intended business rules when testing is over.
2. In another tab, open **Design a set**. Pick a colour, shape, length, finish and art. The preview is an illustration using a generated hand, so physical colours may vary. The estimate adds the selected extras to the service price. A blank base price requires a quote.
3. Choose **Save design**. Create a customer account with a test email and password. Under **Profile**, add a WhatsApp number and optionally a county. Return to **Saved**, open the set, tap **Ask for a quote**, attach a photo if desired and send.
4. In the owner dashboard, open **Requests**. Tap Refresh if needed. Choose **Ask a question** to clarify the idea or **Set a price** to select the right service duration and enter the whole final price. Under **This price covers**, choose the studio, a home visit with travel included, or either location for the same price. The client receives your reply under **My account → Requests**. WhatsApp is optional and you decide when to send a message.
5. In the customer tab, choose the quote, **Accept & choose a time**, and confirm the appointment. A quote alone does not reserve a time. Requesting a change withdraws the old offer until the owner replies.
6. Mark the visit complete in the dashboard. Record the amount received. Check the reward and review option under **My account → Bookings**. A reward can be applied to the next eligible priced booking. A cancellation returns reserved stamps. A guest booking cannot earn account rewards.

## Set up the business

| Where to go | What to do |
| --- | --- |
| **Settings** | Enter the site name, artist's name and introduction. Replace the sample photo. Select the menu currency and the studio's time zone before taking bookings. |
| **Settings → Contact & social links** | Add the business WhatsApp number with country code, public email, Instagram profile URL and Facebook page URL. Only use contact details you want people to see. |
| **Settings → Appointments** | Choose studio visits, home visits or both. Add a public location or share the exact address privately. Set your travel area and the time you need each way. |
| **Services & prices** | Enter each price and save. A blank field shows **Price on request**. Zero is a real zero price. Edit a service to change its duration, category, photo, description or availability. Add new services as needed. |
| **Availability** | Set weekly hours. Use multiple time ranges to leave breaks. Set individual dates for holidays, time off or special opening hours. Existing appointments remain booked. |
| **Gallery** | Add your own designs and choose which appear on the homepage. Hide example designs when your portfolio is ready. |
| **Designer & rewards** | Choose which options clients can use, the extra charge for a full set and whether to offer visit rewards. |
| **Requests** | Open ideas, view private reference photos, reply, quote or close a request. |
| **Insights** | Check recorded payments, traffic, interest by design and county, and searches without matches. |
| **Reviews** | Read client feedback and choose which submitted testimonials to publish. |

On a phone, the dashboard uses the shorter labels **Visits**, **Hours** and **Prices**.

The studio is set to Liberia with +231, Liberian dollars (LRD) and Monrovia time. USD is also available. The sample hours are Monday–Friday 9 am–6 pm, Saturday 9 am–4 pm and Sunday closed. Both visit types are available with 30 minutes of travel reserved each way for home visits. Check these assumptions before launch. Currency changes ask for confirmation before clearing menu prices and setting designer extras to zero. Rewards start off. The example offer is 10% after five completed visits and can be changed. Past and confirmed bookings retain their original price, currency and duration. Set the correct time zone before scheduling future visits.

## Show the entire process

Choose **Gallery → New design**. Enter a name, style, shape, short description, bookable service, colours, keywords and the tools or materials you used. Words such as “burgundy”, “red tips” and “bridal” help clients find that design. Search also recognises shorthand such as “gel pedi”. Clients can filter by category, style and shape and save favourites on their own device.

Use four photos of the same set with permission from the client.

| Photo | What helps the client |
| --- | --- |
| **Before** | Show the unpolished hand or feet in even light. |
| **Process** | Show a technique or the tools in use. |
| **Full set** | Frame the whole finished hand or both feet so the client can see all the nails. |
| **Detail** | Use the clearest close-up as the gallery cover. This is the only required photo. |

Use JPEG, PNG, WebP or AVIF files up to 18 MB each. The site prepares smaller web versions. Keep your originals separately. Select **Feature on home** to promote up to four looks. The most recently featured design appears first. The included photography is generated inspiration. Designs with sample photos retain that label. Switching off **Show sample designs on the website** hides those entries from the public gallery. Replace the service and artist photos separately. Add and feature your own cover for the home page.

## Run a booking

- Clients choose a service or book a particular look, select the visit type, day and time, then enter their WhatsApp number and name. Home visits also require an address. Email and requests are optional. The requested visit type, WhatsApp and county carry through from a quote. The customer can edit contact details, choose whether to save them to their profile and ask for a new quote if the visit location needs to change.
- The calendar offers starts at 30-minute intervals within the next 90 days. It reserves the service duration and any travel time. It requires an hour of notice before the technician's time begins. The server rechecks the slot before confirming it.
- The client gets an on-screen confirmation, a private booking link and a calendar download. The private link shows changes. A calendar download is a snapshot, so replace it if the time changes.
- In **Appointments**, search by name, telephone, request or booking code. Open a visit to see the design, message the client on WhatsApp, add private notes, reschedule or cancel. **New appointment** also lets you book a request received by phone. The appointments screen refreshes while you are viewing it. Refresh manually whenever needed.
- Contact the client directly about any time change, cancellation, private location, travel arrangements or price still to be agreed. The website opens prepared WhatsApp messages for you to review and send. There is no automatic WhatsApp, SMS or email delivery.

## Collect real testimonials

After doing the work, the owner opens the appointment and chooses **Mark complete**. The client can then choose **Reviews → Leave a review → Rate visit**. Each completed appointment can receive one review.

- **Signed-in clients** can also rate their visits from **My account → Bookings**. Clients who sign in from the review screen return to their appointments.
- **Guests** can choose **Remember this visit for reviews on this device** at booking. It starts off unchecked. Up to 12 visits can be remembered, each for up to 120 days, in the same browser. Anyone using that browser can rate a remembered visit. Only use it on a personal device. **Forget visits on this device** removes the browser’s access. It keeps the appointments and submitted reviews.
- **Private links** also work for guests on a different phone. Use the private booking link from the confirmation or ask the studio for the one-use review link. The short reference by itself cannot open a review. After hosting, the owner can share the invitation with that client on WhatsApp. Keep these links private.

The client selects 1–5 stars, writes a review, optionally chooses a public display name and consents to publication. **Reviews → Publish** shows it on the website. **Unpublish** takes it down. The displayed average uses published reviews only. The booking contact, home address and private notes stay out of the public review.

## Understand the reports

Select **Insights** and choose 7, 30 or 90 days. Rank designs by views, saves, requests, bookings, completed visits or paid visits. Custom designs are grouped by shade and shape. Why someone liked a set comes from answers they chose to give. Those answers and selected counties count once per original request or direct booking. A confirmed quote stays linked to the request.

- **Payments received** uses the amounts you record under completed appointments. This is a record of money collected separately. The site does not take payment. Open a completed booking to fix an entry or mark it unpaid. Booked value shows priced appointments created during the period, excluding cancellations. Different currencies are listed separately.
- **Visitors** counts consenting browsers. Visits use a per-tab identifier that expires after inactivity. Views and saves count actions. Choosing **No thanks** still allows normal booking. Change the choice in **Privacy**. The report stores recognised nail phrases and omits raw free text from search. A reporting ID is separate from a customer account.
- **Locations** on the local app show **Local test**. An optional county on the client form is reported separately. Live traffic estimates depend on hosting and network information. They can be missing or inaccurate. The app never asks for GPS.
- **Share by channel** gives separate links for Instagram, Facebook and WhatsApp. Use them only after the public website address is connected. Unmarked visits can appear as direct or unknown.

## Share a look

Choose **Share** on a design, or **Share site** in Settings. Download a branded 1080 × 1920 Story for Instagram, Facebook Stories or WhatsApp Status. Add the public URL with a link sticker where available. Use a design's public link to take clients straight to its photos and booking button.

Once the site has a public HTTPS address, the share panel also offers Facebook and WhatsApp sharing, plus the device's share sheet when supported. The Instagram and Facebook profile links are managed in Settings. You choose when to publish a Story or send a message. The application never asks for your social account passwords.

## Private data and backups

The Desktop copy on the original Mac uses a hidden `.studio-location` file that points to the existing private `.studio-data` folder. Leave that original folder in place. Both local launchers and the backup command use that same database. A missing linked database stops startup so a new empty calendar cannot replace the original by accident. A new machine with only the clean source starts with no customer records. A separate `DATA_DIR` takes precedence over the local pointer.

Keep `package.json` and `vercel.json` together inside `ange-la-nail/`. Keep `.studio-location`, `.studio-data`, `.env.local` and backups private. The included `.env.example` contains only field names and the default time zone. Local sign-in, contacts and bookings are independent of the online database.

The server stores appointments, customer accounts, requests, reviews, website enquiries, protected authenticator records, settings, optional usage counts and uploaded photos in `.studio-data/studio.sqlite` by default. Keep the whole data folder private. Back it up before moving the site or updating the code. Avoid sharing any copy containing this folder. The distribution ZIP contains only the project and example content. The local reset and backup commands below apply only to SQLite.

Double-click **Back Up Studio.command** to create and check a private copy of the local database. Active login sessions, unfinished sign-ins and remembered guest review access are excluded. Keep an additional secure copy of the separate file `.studio-data/AUTHENTICATOR.key` in a different protected location. You need the matching key to restore sign-in. Do not put it inside a release, share it or send it with the database.

For terminal use, run these commands from the project folder. Use the same `DATA_DIR` as the running studio, if configured.

| Command | Purpose |
| --- | --- |
| `npm start` | Start the full server on the local computer. |
| `npm run backup` | Make a consistent SQLite backup, run an integrity check and print its path. Copy backups to a separate private location. |
| `npm run reset-password` | For a forgotten owner password, generate a new private `FIRST-LOGIN.txt`. Your authenticator remains linked. |
| `npm run recover-owner` | Emergency use on your private Mac only if you also lost the owner authenticator and backup codes. This resets the owner password and removes the old owner factor. Link a new device immediately. Customer accounts stay intact. |
| `npm test` | Run the API, calendar, search and privacy checks with temporary databases. |
| `npm run preview` | Rebuild the self-contained HTML demo from the source and starter content. |

To restore, stop the server, keep the old data directory intact, copy a verified backup into a fresh private folder as `studio.sqlite`, copy the matching `AUTHENTICATOR.key` into that same folder and start with `DATA_DIR` pointing to that folder. Everyone signs in again after restoring a backup made with this version. Use the passwords, authenticator entries and unused recovery codes from the time of the backup. Newer codes will not work, and an older code used after the backup may work again. Use **Link a new phone** to refresh your codes and create a new backup whenever you change devices. Check your bookings before resuming normal use.

## Public hosting

Use the [Vercel and PostgreSQL guide](HOSTING.md) for the hosted application. The default launcher keeps using SQLite on your Mac. The Vercel version uses PostgreSQL in two Supabase projects. The salon and booking rules are the same. Changes in the Mac test site do not automatically change live prices, links, availability or enquiries.

**Private links stay on the site that issued them.** Keep the public domain stable after launch. Share your home page or a design page on social media. Only the individual client should receive their private booking and review URLs.

## Project structure

`client/` contains the layouts and browser interactions. `shared/` contains salon defaults, search and booking rules. `server/` contains the web server, access control, photo storage, SQLite and maintenance commands. `build.mjs` assembles the server page and the optional offline demo. `tests/` covers the shared rules and API workflows. The included [server libraries and licences](server/vendor/README.md) support offline time-based codes and QR setup. The fonts are local with their licences in `public/fonts/`. The included [photography notes](PHOTOGRAPHY.md) record the generated concepts and image prompts.
