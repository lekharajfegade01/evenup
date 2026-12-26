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

Every push to `main` then tests, builds and publishes the site.

## Run it on your computer

Needs Node.js 22.12 or newer.

```sh
npm install
npm run dev     # local site
npm test        # money calculations
```

## How it works

- **Theme** switches between Day, Night and Soft dark. The choice is saved on the device. PDF reports always print in the Day colours.
- Amounts are stored as whole paise/cents, so shares always add up exactly.
- A payment is stored like an expense whose only share belongs to the receiver.
- The group's random id is its invite: anyone signed in who has the link can see the group's name and members, and join.
  Expenses are visible only after joining. Share links only with people you want in the group.
- **Contacts** lists each person once, however many groups you share, and only you can see your list. It shows who has
  signed in with Google (a green or red lamp on the G), the groups you share and when they were added. Names are typed only here; for a group you pick from the list. Those who have joined get
  an invite in the app and join with one tap; a contact's personal invite link is needed only once.
- An expense can have several payers, by amount or by percent. It can be split equally, by amount, by percent or by
  shares (2 for a couple, 1 for a single person).
- An expense can have a **bill photo**. The app shrinks it on the phone and keeps it in the database, so no paid file
  storage is needed. The payment that settles the whole group deletes its bill photos, and says so before you save it.
- Each expense has a category. The app picks one from the description, and you can change it.
- **Analysis** shows where the money went, when, and who paid more than their share, for one group or all of them.
  Groups in different currencies are never added together.
- **Full report** can be sent as a WhatsApp summary, downloaded as a CSV file for Excel, or saved as a PDF.
  The summary has no group link in it, because that link is also the invite.
- **How it's worked out**, under Who pays whom, shows the sums behind it: each person's total, item by item, and the payments.
- **Activity** lists everything that happened in a group and who did it: people, expenses, edits and payments.
  The app saves each line together with its change, and nobody can edit a line afterwards.
- Any member can edit or delete any expense. Only the person in charge of a group (whoever made it) can delete it
  or remove someone who has joined. A removed person can't use the invite link again unless that is undone.
- Anyone can **leave a group** from Edit group. Their name and expenses stay, and the person in charge can let them
  back in. The person in charge picks who takes over before leaving.
- **No thanks** turns down an invite. Whoever sent it sees the answer and can ask again.
