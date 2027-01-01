const PALABRAS = '[a-z][a-z0-9]*(?:-[a-z0-9]+)*';

export default {
  extends: ['stylelint-config-standard'],
  rules: {
    'selector-class-pattern': [
      `^${PALABRAS}(?:__${PALABRAS})?(?:--${PALABRAS})?$`,
      { message: 'Usa BEM: bloque__elemento--modificador.' },
    ],
    'selector-max-id': 0,
    'selector-max-compound-selectors': 1,
  },
};
