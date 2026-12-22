export const en = {
  app: {
    name: 'WhereIsMyFlight',
    tagline: 'Where your plane is, and whether it makes you late.',
  },
  trackedFlights: {
    emptyTitle: 'No Tracked Flights yet',
    emptyBody:
      'Add the flight number on your ticket and its date to follow the plane that will fly it.',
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
