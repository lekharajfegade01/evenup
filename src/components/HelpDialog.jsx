import { Dialog } from './ui.jsx';

// Each topic is a heading that opens. Button names here must match the ones on screen.
const TOPICS = [
  ['1. Start a group', [
    'On the main page, press New group. Give it a name and choose what it is for: Trips & events, or Monthly expenses. The main page lists your groups under these two.',
    'Under Who\'s in it, tick people from your contacts, or press Add a new contact. You are added automatically, and they need not have joined yet.',
  ], 'Name it "Goa trip" and tick Asha, Ravi and Sam.'],
  ['2. Invite friends', [
    'Open the group, then People (in Classic it is under More). Copy the invite link, or send it on WhatsApp, only to people you want in the group.',
    'Contacts, on the main page, keeps your friends so you can add them to the next group with one tap.',
  ]],
  ['3. Add an expense', [
    'Open the group and press Add expense. Type the amount and what it was for.',
    'It starts as: paid by you, split equally, today. Press Change for another payer, date or split, or for two or more payers.',
    'You can add a photo of the bill.',
  ], 'Dinner ₹1,200, paid by you, for 4 people: each share is ₹300.'],
  ['4. Ways to split', [
    'Equally: untick anyone who was not part of it.',
    'Amount: type what each one owes. It must add up to the bill.',
    'Percent: type each percent. It must add up to 100.',
    'Shares: use − and + to give each one a number of parts.',
  ], '₹1,000 in shares, Asha 2, Ravi 1, Sam 1: Asha ₹500, Ravi ₹250, Sam ₹250.'],
  ['5. Who pays whom', [
    'The group shows the fewest payments that make everyone even. Press "How it\'s worked out" to see the sums.',
  ], 'You paid ₹900 for you, Ravi and Sam. Ravi pays you ₹300 and Sam pays you ₹300.'],
  ['6. Settle up', [
    'After money changes hands, press Settle up and record it. EvenUp only keeps count, it does not send money.',
    'The payment that settles the whole group removes its bill photos. You are told before you save it.',
  ], 'Ravi gave you ₹300 in cash: record "Ravi paid you ₹300".'],
  ['7. Couples and families', [
    'Open People and use "Count as one". Tick the people who share money. They then have one balance.',
  ], 'Count Asha and Ravi as one: they pay, or get paid, together.'],
  ['8. Monthly expenses', [
    'A Monthly expenses group shows one month at a time, with your share and the bills. Add a bill once as daily, weekly, monthly or yearly. It comes back by itself, but counts only after Mark paid.',
    'For daily and weekly bills the app adds up the month: take off the missed days, then press Mark paid once.',
    'Each bill starts from the date you choose. When it stops, press Edit, tick This bill ends and pick the last date. Press the month name to see the bills on a calendar. Edit changes or removes a bill.',
  ], 'Milk at ₹60 a day in a 31-day month, 2 days missed: ₹1,740 to pay.'],
  ['9. Reports and sharing', [
    'In a group, press More and then Report & analysis (in the Modern looks, press Report at the bottom).',
    'Share or export gives a PDF, an Excel (CSV) file or a WhatsApp summary.',
    'Analysis, on the main page, covers all your groups.',
  ]],
  ['10. Fix a mistake, or leave', [
    'Should someone who left not pay? In People, under Left or removed, you can share their part among the others.',
    'Is one person in the group twice? Open People, press Edit on the name that has not joined, and choose the name it is the same as.',
    'Tap an expense to change or delete it (in the Modern looks, press Edit on it). Activity shows who changed what.',
    'Edit group lets you rename the group or leave it.',
  ]],
  ['11. Looks and offline', [
    'Theme, at the top, changes colours and the logo.',
    'Without internet you see what was last saved. What you add is sent when you are back online.',
  ]],
];

/** How to use the app, topic by topic. */
export default function HelpDialog({ onClose }) {
  return (
    <Dialog title="How to use EvenUp" onClose={onClose}>
      <p className="panel-text">Add what was spent, and EvenUp works out who owes whom. Tap a topic to open it.</p>
      {TOPICS.map(([title, lines, example]) => (
        <details key={title} className="help">
          <summary>{title}</summary>
          <ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
          {example && <p><b>Example:</b> {example}</p>}
        </details>
      ))}
    </Dialog>
  );
}
