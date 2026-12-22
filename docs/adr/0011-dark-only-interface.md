# Dark-only interface

The interface has a single dark theme: flight cards on a deep slate ground, with one lime accent for the Tracked Flight. It no longer follows the phone's light or dark setting. The Traveller asked for this look, modelled on boarding-pass-style flight cards, and one theme halves the colours to keep legible and in contrast. The colours are tokens at the top of `src/ui/styles.css`, so a light theme could come back as a second set of values without touching the components.
