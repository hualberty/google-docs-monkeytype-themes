import * as settings from '../../src/settings';
import { THEMES } from '../../src/theme';

// A bare test popup. Milestone 3 replaces it with the one from Lichess Themes.
const theme = document.querySelector<HTMLSelectElement>('#theme')!;
const method = document.querySelector<HTMLSelectElement>('#method')!;

theme.append(...Object.keys(THEMES).map((id) => new Option(id.replaceAll('_', ' '), id)));
theme.value = await settings.themeId.getValue();
method.value = await settings.method.getValue();

theme.addEventListener('change', () => settings.themeId.setValue(theme.value));
method.addEventListener('change', () =>
  settings.method.setValue(method.value as settings.Method),
);
