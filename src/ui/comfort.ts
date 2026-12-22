import { onPref, prefs } from '../preferences.ts';

/** Puts the text size and "less movement" on <html>, where css/comfort.css picks them up. */
const root = document.documentElement;
const apply = () => {
  root.style.setProperty('--text', String(prefs.text));
  root.toggleAttribute('data-calm', prefs.calm);
};
apply();
onPref((name) => (name === 'text' || name === 'calm') && apply());
