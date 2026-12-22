# WhereIsMyFlight

A personal iPhone web app: one person saves the flights they are about to take, and for each one sees which Aircraft will fly it, what that Aircraft has been doing since its Overnight Stop, where it is right now, and whether that makes their departure late.

## Language

**Traveller**:
The one person who uses the app. There is no sign-in; the server knows nothing about them.
_Avoid_: User, passenger, account

### Flights

**Tracked Flight**:
A flight the Traveller follows, saved on the phone as a Ticketed Flight Number and a departure date. It is deleted automatically, with everything stored about it, once it has landed (or 24 h after its scheduled departure).
_Avoid_: Saved flight, booking, trip, watch

**Ticketed Flight Number**:
The flight number as printed on the Traveller's ticket, in IATA form (AF1234) or ICAO form (AFR1234). It may be a codeshare.
_Avoid_: Flight code, flight ID

**Codeshare**:
A Ticketed Flight Number sold by one airline for a flight another airline operates (e.g. KL2005 operated as AF1234).
_Avoid_: Partner flight

**Operating Flight**:
The flight actually flown, under the operating airline's own number. Every Tracked Flight resolves to exactly one Operating Flight.
_Avoid_: Real flight, actual flight

**Leg**:
One flight of an Aircraft from one airport to another, with its Airline Times.
_Avoid_: Segment, hop, sector

### Aircraft

**Aircraft**:
The physical plane, identified by its Registration.
_Avoid_: Plane, tail, equipment

**Registration**:
The Aircraft's unique identifier painted on it (e.g. F-HBXA).
_Avoid_: Plane number, tail number, immatriculation

**Aircraft Type**:
The model of an Aircraft (e.g. A320neo, 787-9). It decides the Minimum Turnaround.
_Avoid_: Model, equipment

**Assignment**:
The link between an Operating Flight and the Aircraft the airline plans to fly it with. Airlines often publish it only 24 h to a few hours before departure. Until then the Tracked Flight is Unassigned.
_Avoid_: Tail assignment, allocation

**Swap**:
A change of Assignment: the airline replaces the Aircraft of an Operating Flight. The phone detects it by comparing with the Registration it last saw.
_Avoid_: Aircraft change, substitution

**Position**:
Where the Aircraft is right now, shown as a text status ("In the air from Lisbon, lands 14:05", "On the ground at Nice since 12:40"). It comes from public ADS-B data.
_Avoid_: Location, tracking

### Rotation and prediction

**Rotation**:
The chain of Legs the Aircraft flies from its last Overnight Stop up to and including the Tracked Flight's Operating Flight. This is the "planning of the plane".
_Avoid_: Planning, schedule, itinerary, history

**Overnight Stop**:
A stretch of more than 6 hours on the ground. The Rotation starts after the most recent one before the Tracked Flight.
_Avoid_: Night stop, layover

**Inbound Leg**:
The Leg just before the Tracked Flight in the Rotation, which brings the Aircraft to the departure airport.
_Avoid_: Previous flight, incoming flight

**Turnaround**:
The time an Aircraft spends on the ground between two Legs.
_Avoid_: Turn, ground time

**Minimum Turnaround**:
The shortest realistic Turnaround for an Aircraft Type, from a built-in table (e.g. ~35 min for an A320 or 737, ~75 min for widebodies).
_Avoid_: MCT (that is the minimum connection time for passengers)

**Airline Times**:
The scheduled, estimated and actual times the airline publishes for a Leg.
_Avoid_: Raw times, official times

**Predicted Departure**:
The app's own estimate of the earliest realistic departure of the Tracked Flight: the Inbound Leg's arrival (actual, else estimated, else scheduled) plus the Minimum Turnaround, never earlier than the scheduled departure. It is always labelled as an estimate and shown with its steps.
_Avoid_: Real delay, forecast

**Predicted Arrival**:
The Predicted Departure plus the Tracked Flight's scheduled flight time. Shown with the Predicted Departure, and labelled as an estimate too.
_Avoid_: ETA (that is the airline's estimated arrival)

**Time View**:
Which time is shown for the Tracked Flight: Predicted (the default) or Airline. The Traveller switches it, and the phone remembers the choice.
_Avoid_: Mode, raw/estimated

**Clock**:
Which time zone times are shown in: Airport Time (the local time of the airport each time refers to, the default) or Device Time (the phone's time zone). The Traveller switches it, and the phone remembers the choice.
_Avoid_: Time zone mode

### Data and access

**Snapshot**:
The last fetched Assignment, Rotation and Position of a Tracked Flight, kept on the phone so the app still shows something offline, marked with when it was fetched.
_Avoid_: Cache (that is the server's), offline data

**Lookahead Window**:
How far ahead the app looks up Tracked Flights: about 2 days. A flight departing later is shown without any request to the Flight Data Provider.
_Avoid_: Horizon

**Flight Data Provider**:
The paid service that answers Assignment, Codeshare and Rotation questions: FlightAware AeroAPI.
_Avoid_: API, backend

**Position Source**:
The free ADS-B network that answers where an Aircraft is right now: adsb.lol.
_Avoid_: Tracker, radar

**Proxy**:
The app's own small server. It holds the Flight Data Provider's key, caches answers for a few minutes, and stores nothing about the Traveller.
_Avoid_: Backend, API server

**Access Code**:
A secret the Traveller enters once on the phone. The Proxy refuses any request without it.
_Avoid_: Password, token, API key

**Monthly Budget**:
The Flight Data Provider spend the Proxy allows itself each month, set to stay within the free credit. Once reached, the Proxy refuses new lookups until the next month.
_Avoid_: Quota, limit, cap
