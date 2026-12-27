import js from '@eslint/js';
import htmlParser from '@html-eslint/parser';
import project from './scripts/eslint-rules.js';
import globals from 'globals';

const ui = 'public/{components,pages}/**';
const storage = { name: 'localStorage', message: 'Use the module that owns this storage key.' };
const logging = { name: 'console', message: 'Use BS.logError or BS.logEvent.' };

// The runtime scripts take window as a function parameter, so a check
// for global references alone would miss window.localStorage and friends.
function restrictBrowserApis(...apis) {
	return {
		'no-restricted-globals': ['error', ...apis],
		'no-restricted-properties': [
			'error',
			...apis.map(({ name, message }) => ({
				object: 'window',
				property: name,
				message
			}))
		]
	};
}

export default [
	{
		ignores: [
			'node_modules/**',
			'dist/**',
			'.svelte-kit/**',
			'downloads/**',
			'test-results/**',
			'playwright-report/**',
			'public/vendor/**',
			'public/assets/shows.json',
			'scripts/**/*.ts',
			'package-lock.json'
		]
	},
	{
		...js.configs.recommended,
		files: ['**/*.{js,mjs,cjs}']
	},
	{ plugins: { project } },
	{
		files: ['public/**/*.html'],
		languageOptions: { parser: htmlParser },
		rules: {
			'project/icon-button-labels': 'error',
			'project/native-controls': 'error',
			'project/no-inline-handlers': 'error'
		}
	},
	{
		files: [ui + '/*.html'],
		rules: {
			'project/template-id-prefix': 'error',
			'project/unique-template-refs': 'error',
			'project/no-inline-scripts': 'error'
		}
	},
	{
		files: [ui + '/*.html'],
		ignores: ['public/components/icon/icon.html', 'public/components/scene/scene.html'],
		rules: { 'project/sprite-icons': 'error' }
	},
	{
		files: ['public/**/*.js'],
		languageOptions: {
			ecmaVersion: 5,
			sourceType: 'script',
			globals: globals.browser
		},
		rules: {
			...restrictBrowserApis(storage, logging),
			'project/explain-any': 'error',
			'no-extend-native': 'error',
			'no-warning-comments': [
				'error',
				{ terms: ['@ts-ignore', '@ts-expect-error', '@ts-nocheck'], decoration: ['*', '/'] }
			],
			'no-var': 'off',
			'no-unused-vars': ['error', { caughtErrorsIgnorePattern: '^_' }],
			'prefer-const': 'off'
		}
	},
	{
		files: ['public/core/app.js'],
		rules: restrictBrowserApis(storage)
	},
	{
		files: ['public/core/limit.js', 'public/core/watched.js', 'public/errors/errors.js'],
		rules: restrictBrowserApis(logging)
	},
	{
		files: ['public/**/*.js'],
		ignores: ['public/core/app.js', 'public/errors/errors.js'],
		rules: { 'project/no-direct-report': 'error' }
	},
	{
		files: [ui + '/*.js'],
		rules: { 'project/no-html-in-js': 'error', 'project/no-direct-title': 'error' }
	},
	{
		files: ['public/components/**/*.js'],
		rules: { 'project/no-component-state-access': 'error' }
	},
	{
		files: ['eslint.config.js', 'scripts/eslint-rules.js'],
		languageOptions: {
			ecmaVersion: 'latest',
			sourceType: 'module',
			globals: globals.node
		}
	}
];
