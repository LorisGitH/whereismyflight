export const en = {
  app: {
    name: 'WhereIsMyFlight',
    tagline: 'Where your plane is, and whether it makes you late.',
    loading: 'Loading…',
    storageUnavailable:
      "WhereIsMyFlight can't store data in this browser. Private browsing can block storage: try a normal window.",
    saveFailed:
      "Couldn't save. Check that your browser allows this site to store data, then try again.",
  },
  nav: {
    settings: 'Settings',
    back: 'Back',
  },
  accessCode: {
    title: 'Connect to your server',
    intro:
      'Enter the Access Code of your WhereIsMyFlight server. You only need to do this once on this phone.',
    label: 'Access Code',
    continue: 'Continue',
    save: 'Save',
    checking: 'Checking…',
    saved: 'Saved',
    wrong: 'Wrong code',
    unreachable:
      "Couldn't reach the server. Check your connection and try again.",
  },
  settings: {
    title: 'Settings',
  },
  addFlight: {
    title: 'Add a flight',
    flightNumber: 'Flight number',
    flightNumberHint: 'As on your ticket, e.g. AF1234',
    date: 'Departure date',
    submit: 'Add flight',
    duplicate: "You're already tracking this flight",
    flightNumberErrors: {
      empty: 'Enter the flight number on your ticket',
      unexpectedCharacters: 'Use only letters and digits, e.g. AF1234',
      invalidAirline: 'Start with the airline code, e.g. AF or AFR',
      missingNumber: 'Add the number after the airline code',
      numberTooLong: 'Flight numbers have at most 4 digits',
      numberZero: "There's no flight number 0",
    },
    dateErrors: {
      empty: 'Pick the departure date',
      invalidDate: 'Pick a valid date',
    },
  },
  trackedFlights: {
    listTitle: 'Your flights',
    emptyTitle: 'No Tracked Flights yet',
    emptyBody:
      'Add the flight number on your ticket and its date to follow the plane that will fly it.',
    remove: 'Remove',
    removeLabel: 'Remove {{flight}} on {{date}}',
    route: '{{from}} → {{to}}',
  },
  summary: {
    beyondLookahead: 'Looked up from 2 days before departure',
    notFetched: 'Not looked up yet',
    cancelled: 'Cancelled',
    unassigned: 'Plane not assigned yet',
    predictedLate:
      'Plane {{registration}} · predicted {{time}}, +{{delay}} min',
    predictedOnTime: 'Plane {{registration}} · predicted {{time}}, on time',
    departs: 'Plane {{registration}} · departs {{time}}',
  },
  whereabouts: {
    airborneFrom: 'In the air from {{city}}, lands {{time}}',
    airborne: 'In the air',
    onGroundSince: 'On the ground at {{city}} since {{time}}',
    onGroundAt: 'On the ground at {{city}}',
    onGround: 'On the ground',
    notSeenFlying: 'Not seen right now. Due to land in {{city}} at {{time}}',
    notSeenLanded: 'Not seen right now. Last landed in {{city}} at {{time}}',
    notSeen: 'Not seen right now',
  },
};

export type Translation = typeof en;
