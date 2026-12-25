import * as settings from '../../src/settings';
import { THEMES } from '../../src/theme';

// A bare test popup. Milestone 3 replaces it with the one from Lichess Themes.
const theme = document.querySelector<HTMLSelectElement>('#theme')!;
const method = document.querySelector<HTMLSelectElement>('#method')!;

// Read the settings before filling the list, so an early choice isn't lost.
const [themeId, methodName] = await Promise.all([
  settings.themeId.getValue(),
  settings.method.getValue(),
]);
theme.append(...Object.keys(THEMES).map((id) => new Option(id.replaceAll('_', ' '), id)));
theme.value = themeId;
method.value = methodName;

theme.addEventListener('change', () => settings.themeId.setValue(theme.value));
method.addEventListener('change', () =>
  settings.method.setValue(method.value as settings.Method),
);
