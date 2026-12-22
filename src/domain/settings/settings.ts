/** Which departure time leads: the app's Predicted Departure, or the Airline Times. */
export type TimeView = 'predicted' | 'airline';

/** Which time zone times are shown in: each airport's own, or the phone's. */
export type Clock = 'airport' | 'device';

/** The Traveller's choices, kept on the phone (ADR 0005). */
export interface Settings {
  /** Sent to the Proxy with every request; absent until the Traveller enters it. */
  accessCode?: string;
  timeView: TimeView;
  clock: Clock;
}

export const DEFAULT_SETTINGS: Settings = {
  timeView: 'predicted',
  clock: 'airport',
};
