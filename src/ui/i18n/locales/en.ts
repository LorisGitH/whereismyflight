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
    beyondLookahead: 'Lookups start 2 days before departure',
    notFetched: 'Not looked up yet',
    cancelled: 'Cancelled',
    unassigned: 'Plane not assigned yet',
    predictedLate:
      'Plane {{registration}} · predicted {{time}}, +{{delay}} min',
    predictedOnTime: 'Plane {{registration}} · predicted {{time}}, on time',
    departs: 'Plane {{registration}} · departs {{time}}',
  },
  flight: {
    openLabel: 'Open {{flight}} on {{date}}',
    route: '{{fromCity}} {{from}} → {{toCity}} {{to}}',
    operatedAs: 'Operated as {{flight}}',
    scheduledDeparture: 'Scheduled departure {{time}}',
    lookingUp: 'Looking up…',
    refresh: 'Refresh',
    refreshing: 'Refreshing…',
    updatedJustNow: 'Updated just now',
    updatedMinutesAgo: 'Updated {{minutes}} min ago',
    updatedAt: 'Updated at {{time}}',
    offlineUpdated: 'Offline · updated {{time}}',
    missing: 'This flight is no longer tracked.',
  },
  problem: {
    accessDenied: 'The server refused the Access Code. Check it in Settings.',
    budgetReached: "This month's lookups are used up until {{date}}.",
    flightNotFound:
      'No flight {{flight}} found on {{date}}. Check the number and date on your ticket.',
    beyondLookahead: 'Lookups start 2 days before departure.',
    providerBusy: 'The flight data service is busy. Try again in a minute.',
    providerUnavailable: "The flight data service isn't answering right now.",
    invalid: "This flight can't be looked up.",
    unreachable: "You're offline. Connect to look this flight up.",
  },
  plane: {
    title: 'Your plane',
    assigned: 'Plane {{registration}} · {{type}}',
    unassigned: 'Plane not assigned yet',
    planned: 'Planned aircraft: {{type}}',
    swap: 'Plane changed: {{from}} → {{to}} at {{time}}',
    positionCredit: 'Position data: adsb.lol contributors (ODbL)',
  },
  prediction: {
    title: 'Predicted departure',
    estimate: 'Estimate',
    late: '+{{minutes}} min',
    onTime: 'On time',
    inbound_actual: 'Inbound {{flight}} landed at {{time}}',
    inbound_estimated: 'Inbound {{flight}} expected at {{time}}',
    inbound_scheduled: 'Inbound {{flight}} scheduled at {{time}}',
    turnaround: '+ {{minutes}} min turnaround ({{type}})',
    turnaroundUnknownType:
      '+ {{minutes}} min turnaround ({{type}}: type unknown, narrowbody assumed)',
    result: '= {{time}}',
    heldBySchedule:
      '= {{earliest}}, before the scheduled {{scheduled}}, which holds',
    unassigned: 'No prediction until a plane is assigned.',
    noInboundLeg:
      "No prediction: this is the plane's first flight after its overnight stop.",
    inboundLegCancelled: 'No prediction: the inbound flight is cancelled.',
    trackedFlightCancelled: 'This flight is cancelled.',
    alreadyDeparted: 'This flight has left.',
  },
  rotation: {
    title: "The plane's day",
    leg: '{{flight}} {{from}} → {{to}}',
    times: 'Departure {{departure}} · Arrival {{arrival}}',
    time: '{{time}} {{airport}} ({{kind}})',
    inbound: 'Inbound',
    yours: 'Your flight',
    onGround: '{{minutes}} min on the ground at {{airport}}',
    short: 'Due {{minutes}} min after the next departure at {{airport}}',
  },
  timeKind: {
    actual: 'actual',
    estimated: 'expected',
    scheduled: 'scheduled',
  },
  legStatus: {
    scheduled: 'Scheduled',
    departed: 'In the air',
    landed: 'Landed',
    cancelled: 'Cancelled',
    diverted: 'Diverted',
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
