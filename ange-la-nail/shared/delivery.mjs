import { check, validDay } from './calendar.mjs';
import { clean } from './actions.mjs';
import { projectStage } from './tracking.mjs';

// Project records outlive the original contact form. No phone, invite, chat or brief is copied.
export const deliverySteps = ['Planning', 'Design', 'Development', 'Testing', 'Client approval', 'Delivery'];
export const receiptMethods = ['Mobile money', 'Bank transfer', 'Cash', 'Card', 'Other'];
export const isWonEnquiry = (m) =>
  projectStage(m) === 'won' || (m.status === 'archived' && m.tracking?.previous === 'won');

export function newDelivery(enquiry, now) {
  check(isWonEnquiry(enquiry), 'Mark the enquiry Won to start a project.');
  const { id, reference, name, business, type } = enquiry;
  return {
    id,
    reference,
    name,
    business,
    type,
    created: now,
    updated: now,
    version: 1,
    price: null,
    currency: '',
    due: '',
    demo: false,
    completed: [],
    payments: [],
    history: [],
  };
}

// All amounts in the projects API and database are integer hundredths, including LRD.
export function toProjectCents(input, label) {
  const raw = clean(input, 13, label, true);
  check(/^\d{1,10}(\.\d{1,2})?$/.test(raw), 'Enter a positive amount with up to two decimal places.');
  const [whole, part = ''] = raw.split('.');
  const cents = Number(whole) * 100 + Number(part.padEnd(2, '0'));
  check(cents > 0, label + ' must be greater than zero.');
  return cents;
}
export function deliveryBalance(project) {
  const paid = project.payments.reduce((sum, p) => sum + (p.voided ? 0 : p.amount), 0);
  return { paid, due: project.price == null ? null : project.price - paid };
}
export function deliveryTotals(projects) {
  const totals = {};
  for (const project of projects) {
    if (project.demo || project.price == null) continue;
    const line = (totals[project.currency] ||= { price: 0, paid: 0, due: 0 });
    const { paid, due } = deliveryBalance(project);
    line.price += project.price;
    line.paid += paid;
    line.due += due;
  }
  return totals;
}
export const delivered = (project) => project.completed.length === deliverySteps.length;
export const deliveryPercent = (project) =>
  Math.round((100 * project.completed.length) / deliverySteps.length);

export function changeDelivery(previous, body, now, today) {
  check(previous, 'This project is no longer available. Refresh Projects.', 404);
  check(
    body.version === previous.version,
    'This project changed. Refresh Projects before saving again.',
    409,
  );
  const project = { ...previous, version: previous.version + 1, updated: now };
  const { paid, due } = deliveryBalance(previous);
  const note = () => clean(body.note, 800, 'Note');
  const log = (title, text) => {
    project.history = [...previous.history, { at: now, title, text }];
  };
  switch (body.operation) {
    case 'details': {
      const price = body.price === '' ? null : toProjectCents(body.price, 'Project price');
      const currency = price == null ? '' : body.currency;
      check(price == null || ['USD', 'LRD'].includes(currency), 'Choose USD or LRD.');
      check(typeof body.demo === 'boolean', 'Choose the project type.');
      check(
        !previous.payments.length || body.demo === previous.demo,
        'The project type is locked after the first payment.',
      );
      check(!paid || currency === previous.currency, 'Keep the currency used for the recorded payments.');
      check(!paid || price >= paid, 'The price cannot be less than the amount already paid.');
      check(body.due === '' || validDay(body.due), 'Choose a valid target date.');
      const changes = [];
      if (price !== previous.price || currency !== previous.currency)
        changes.push(
          price == null
            ? 'Agreed price removed'
            : 'Agreed price ' + currency + ' ' + (price / 100).toFixed(2),
        );
      if (body.due !== previous.due)
        changes.push(body.due ? 'Target date ' + body.due : 'Target date removed');
      if (body.demo !== previous.demo) changes.push(body.demo ? 'Test project' : 'Client project');
      check(changes.length, 'There are no changes to save.');
      Object.assign(project, { price, currency, demo: body.demo, due: body.due });
      log('Project details updated', changes.join('. '));
      break;
    }
    case 'milestone': {
      const step = deliverySteps[previous.completed.length];
      check(step && body.step === step, 'Choose the next unfinished milestone.');
      check(step !== 'Delivery' || body.confirmed === true, 'Confirm the website has been handed over.');
      project.completed = [...previous.completed, now];
      log(step === 'Delivery' ? 'Website delivered' : step + ' completed', note());
      break;
    }
    case 'reopen-step': {
      check(previous.completed.length > 0, 'No completed milestone to reopen.');
      project.completed = previous.completed.slice(0, -1);
      log(deliverySteps[project.completed.length] + ' reopened', note());
      break;
    }
    case 'note':
      log('Progress update', clean(body.note, 800, 'Progress update', true));
      break;
    case 'payment': {
      check(previous.price != null, 'Save the agreed price before adding a payment.');
      check(body.currency === previous.currency, 'Check the project currency and try again.');
      const amount = toProjectCents(body.amount, 'Payment');
      check(validDay(body.day) && body.day <= today, 'Enter a valid payment date up to today.');
      check(receiptMethods.includes(body.method), 'Choose a payment method.');
      check(typeof body.key === 'string' && /^[a-f0-9]{32}$/.test(body.key), 'Reopen the payment form.');
      const receipt = clean(body.receipt, 80, 'Receipt reference');
      check(!previous.payments.some((p) => p.key === body.key), 'This payment was already recorded.', 409);
      check(
        !receipt ||
          !previous.payments.some((p) => !p.voided && p.receipt.toLowerCase() === receipt.toLowerCase()),
        'That receipt is already on this project. Check the payments below.',
        409,
      );
      check(
        amount <= due,
        'Payment exceeds the remaining balance. Check the amount or update the agreed price.',
      );
      project.payments = [
        ...previous.payments,
        {
          key: body.key,
          amount,
          currency: previous.currency,
          day: body.day,
          method: body.method,
          receipt,
          note: note(),
          created: now,
          voided: null,
          reason: '',
        },
      ];
      break;
    }
    case 'void-payment': {
      const payment = previous.payments.find((p) => p.key === body.key);
      check(payment && !payment.voided, 'Select a recorded payment to void.');
      const reason = clean(body.reason, 240, 'Reason for correction', true);
      project.payments = previous.payments.map((p) => (p === payment ? { ...p, voided: now, reason } : p));
      break;
    }
    default:
      check(false, 'Choose a project action.');
  }
  return project;
}
