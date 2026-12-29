# EvenUp

Split shared expenses with friends and see who owes whom. React app, hosted on GitHub Pages, with data in Firebase.

Made by Lekharaj Fegade.

Until Firebase is connected the app runs in **demo mode**: everything works, but data stays in one browser.

## 1. Connect Firebase (free, no card needed)

1. Open <https://console.firebase.google.com> and create a project. Google Analytics isn't needed.
2. **Authentication** > Get started > Sign-in method > enable **Google**.
3. **Authentication** > Settings > Authorized domains > add `YOUR-USERNAME.github.io`.
4. **Firestore Database** > Create database > pick a location near you > **production mode**.
5. Firestore > **Rules** > replace everything with the contents of [`firestore.rules`](firestore.rules) > **Publish**.
   Don't skip this: these rules are what keep each group's expenses private.
6. Project settings (gear icon) > Your apps > Web (`</>`) > register an app, then copy the `firebaseConfig` values
   into [`src/firebase-config.js`](src/firebase-config.js), replacing `null`.

The config values are meant to be public. They identify the project; the rules control access.

## 2. Put it on GitHub Pages

1. Push this folder to a public GitHub repository, on the `main` branch.
2. In the repository: Settings > Pages > Source > **GitHub Actions**.
3. In [`index.html`](index.html), change `og:image` to your own site's address. WhatsApp shows that picture under a link.

Every push to `main` then tests, builds and publishes the site.

## Run it on your computer

Needs Node.js 22.12 or newer.

```sh
npm install
npm run dev     # local site
npm test        # checks the sums and other logic
npm run test:rules   # checks firestore.rules in a local emulator; needs Java 25 or newer
```

## How it works

- The logo is a balance with two people's coins. When the site opens, one coin crosses over and both sides become even. Tap to skip.
- On the main page, groups are listed under **Trips & events** or **Monthly expenses**.
- The groups list shows when each group was started, and a new group with a name you already use gets a hint to tell them apart.
- A couple or family can be counted as one in People: they show as one line with one balance, while each expense stays per person.
- A new group is for Trips & events or Monthly expenses; Edit group changes it. Older groups with the Home picture count as monthly. A monthly group shows one month at a time, with your share and its bills. A bill comes daily, weekly, monthly or yearly; daily and weekly ones are added up for the month, less the missed days. A bill can be given an end date, when it is added or later; earlier months keep it. A bill counts as paid when that month has an expense with the same name.
- **?**, on the main page, explains how to use the app, with short examples.
- **Theme** (new users start in Modern, light or dark like their phone) switches between the Classic looks (Day, Night, Wood, Plum) and the Modern ones (Soft dark, Soft light). Each family
  has a Custom choice where you pick the background, card and main button colours. The theme is saved to the account, so it follows the person to other devices; the logo stays on the device.
- Without a connection the app shows what was last saved on the device. What you add then is sent once you're back online.
- Amounts are stored as whole paise/cents, so shares always add up exactly. You can type 12.50 or 12,50.
- A payment is stored like an expense whose only share belongs to the receiver.
- The group's random id is its invite: anyone signed in who has the link can see the group's name and members, and join.
  Expenses are visible only after joining. Share links only with people you want in the group. A group can hold 50 people.
- **Contacts** lists each person once, however many groups you share, and only you can see your list. It shows who has
  signed in with Google (a green or red lamp on the G), the groups you share and when they were added. Names are typed only here; for a group you pick from the list. Those who have joined get
  an invite in the app and join with one tap; a contact's personal invite link is needed only once.
- Expenses are listed **by date**: one row per day with its total, newest first. Tap a day to open or close it.
  Payments between people have their own tab beside it, with how much is paid back so far and who recorded each one.
- Adding an expense drops a coin in the slot; recording a payment sends coins from the payer to the receiver.
- An expense can have several payers, by amount or by percent. It can be split equally, by amount, by percent or by
  shares (2 for a couple, 1 for a single person).
- An expense can have a **bill photo**. The app shrinks it on the phone and keeps it in the database, so no paid file
  storage is needed. The payment that settles the whole group deletes its bill photos, and says so before you save it.
- Each expense has a category. The app picks one from the description, and you can change it.
- **Analysis**, on the home screen, shows where the money went, when, and who paid more than their share, for one group or all of them.
  Groups in different currencies are never added together.
- **Report & analysis**, inside a group, shows that group only and has one **Share or export** button: a PDF, a CSV file for Excel, or a WhatsApp summary. The PDF comes from the browser's print window, in your theme with the group's scene on top. An iPhone or iPad doesn't always open that window, so there the app writes the file itself, with its own look and no scene.
  The summary has no group link in it, because that link is also the invite.
- **How it's worked out**, under Who pays whom, shows the sums behind it: each person's total, item by item, and the payments.
- **Activity** lists everything that happened in a group and who did it, with old and new values. It can show only expenses, payments or group changes.
  The app saves each line together with its change, and nobody can edit a line afterwards.
- **Settle together** (under People) makes a couple, a family or any set of people pay and be paid as one. It changes only
  who pays whom, not the expenses, and can be changed at any time.
- Any member can edit or delete any expense. Only the person in charge of a group (whoever made it) can delete it
  or remove someone who has joined. A removed person can't use the invite link again unless that is undone.
- Anyone can **leave a group** from Edit group. Their name and expenses stay, and the person in charge can let them
  back in. The person in charge picks who takes over before leaving.
- **No thanks** turns down an invite. Whoever sent it sees the answer and can ask again.
