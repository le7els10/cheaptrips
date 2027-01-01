import tseslint from 'typescript-eslint';

const prohibir = (capas, mensaje) => ({
  'no-restricted-imports': [
    'error',
    { patterns: [{ group: capas.map((capa) => `**/${capa}/**`), message: mensaje }] },
  ],
});

export default tseslint.config(
  { ignores: ['node_modules', '.wrangler', 'tmp', 'dist'] },
  ...tseslint.configs.recommended,
  { rules: { 'no-empty': ['error', { allowEmptyCatch: false }], eqeqeq: 'error' } },
  {
    files: ['src/dominio/**'],
    rules: prohibir(
      ['aplicacion', 'infraestructura', 'http'],
      'El dominio no depende de otras capas.',
    ),
  },
  {
    files: ['src/aplicacion/**'],
    rules: prohibir(['infraestructura', 'http'], 'La aplicación solo depende del dominio.'),
  },
  {
    files: ['src/http/**'],
    rules: prohibir(['infraestructura'], 'HTTP recibe sus dependencias desde src/index.ts.'),
  },
);
