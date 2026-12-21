import ts from 'typescript-eslint'
export default ts.config(
  { ignores: ['**/dist/**', '**/coverage/**', 'test-results/**', 'playwright-report/**', '.vercel/**'] },
  ...ts.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
)
