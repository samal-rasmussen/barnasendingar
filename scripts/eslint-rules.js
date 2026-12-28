import { hash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { parse } from 'comment-parser';

function hasExplanation(comment) {
	const text = comment.value.replace(/^\s*\*+/gm, '').trim();
	return text.length > 0 && !/^(@|eslint\b)/.test(text);
}

// Casts often follow code on their line (var BS = ...), so look above
// the line, ignoring trailing comments on other statements and directives.
function hasCommentAbove(source, node, above) {
	if (!above || above.loc.end.line !== node.loc.start.line - 1) return false;
	const { line, column } = above.loc.start;
	if (source.lines[line - 1].slice(0, column).trim()) return false;
	return hasExplanation(above);
}

// Check for a reason beside each explicit any. Whether that reason
// justifies giving up type checking is still a question for review.
const explainAny = {
	meta: {
		type: 'problem',
		messages: {
			missing: 'Explain why this type needs any in a comment beside it or directly above it.'
		}
	},
	create(context) {
		const source = context.sourceCode;
		const comments = source.getAllComments();
		return {
			TSAnyKeyword(node) {
				const explained = comments.some(
					(comment) =>
						hasCommentAbove(source, node, comment) ||
						(comment.loc.start.line === node.loc.start.line && hasExplanation(comment))
				);
				if (!explained) context.report({ node, messageId: 'missing' });
			},
			Program() {
				for (const [index, comment] of comments.entries()) {
					if (comment.type !== 'Block' || !comment.value.startsWith('*')) continue;
					const [doc] = parse(source.getText(comment));
					if (!doc || doc.description || hasCommentAbove(source, comment, comments[index - 1]))
						continue;

					for (const tag of doc.tags) {
						// A string literal such as 'any' is a perfectly specific type.
						const type = tag.type.replace(/'[^']*'|"[^"]*"/g, '');
						if (!/\bany\b/.test(type) || tag.description) continue;
						const first = tag.source[0];
						const line = comment.loc.start.line + first.number;
						const column = source.lines[line - 1].indexOf(
							'@' + tag.tag,
							first.number ? 0 : comment.loc.start.column
						);
						context.report({ loc: { line, column }, messageId: 'missing' });
					}
				}
			}
		};
	}
};

// A directive can be on the last line of a multi-line comment, even
// when the comment starts with prose. Check line starts, not mentions.
const noTypeSuppression = {
	meta: { type: 'problem' },
	create(context) {
		return {
			Program() {
				for (const comment of context.sourceCode.getAllComments()) {
					const directive = comment.value.match(
						/^[\s*/]*(@ts-(?:ignore|expect-error|nocheck))\b/im
					);
					if (directive)
						context.report({
							node: comment,
							message: 'Fix the type error instead of suppressing it with {{directive}}.',
							data: { directive: directive[1] }
						});
				}
			}
		};
	}
};

// The fixture replaces the catalogue and blocks outside requests. Type
// imports (such as Page) can still come directly from Playwright.
const e2eFixture = {
	meta: { type: 'problem' },
	create(context) {
		const fixture = resolve(import.meta.dirname, '../tests/e2e/app.ts');
		const required = new Set(['test', 'expect']);
		let bypass;
		return {
			ImportDeclaration(node) {
				if (node.importKind === 'type') return;
				const from = node.source.value;
				const isFixture =
					from.startsWith('.') && resolve(dirname(context.filename), from) === fixture;
				for (const specifier of node.specifiers) {
					if (specifier.importKind === 'type') continue;
					const name = specifier.imported?.name;
					if (isFixture) {
						required.delete(name);
					} else if (
						name === 'test' ||
						name === 'expect' ||
						(!name && ['@playwright/test', 'playwright/test'].includes(from))
					) {
						bypass = specifier;
					}
				}
			},
			'Program:exit'(node) {
				if (bypass || required.size) {
					context.report({
						node: bypass || node,
						message:
							'Import test and expect from tests/e2e/app.ts to use the fixture catalogue and block outside requests.'
					});
				}
			}
		};
	}
};

function iconOnly(button) {
	let svg = false;
	let text = false;
	function visit(node) {
		if (node.type === 'Text' && node.value.trim()) text = true;
		if (node.type !== 'Tag') return;
		if (node.name.toLowerCase() === 'svg') {
			// An SVG title is not a visible button label.
			svg = true;
			return;
		}
		node.children.forEach(visit);
	}
	visit(button);
	return svg && !text;
}

const iconButtonLabels = {
	meta: {
		type: 'problem',
		messages: { missing: 'Icon-only buttons need a non-empty {{attribute}} attribute.' }
	},
	create(context) {
		return {
			Tag(node) {
				if (node.name.toLowerCase() !== 'button') return;
				const attributes = new Map(
					node.attributes.map((attr) => [attr.key.value.toLowerCase(), attr.value?.value.trim()])
				);
				if (!attributes.get('class')?.split(/\s+/).includes('button-icon') && !iconOnly(node))
					return;
				for (const attribute of ['aria-label', 'title']) {
					if (!attributes.get(attribute)) {
						context.report({ node: node.openStart, messageId: 'missing', data: { attribute } });
					}
				}
			}
		};
	}
};

// Match direct access in both BS.foo and window.BS['foo'] form. A dynamic
// lookup like refs[title] does not name a property we can check here.
function property(node) {
	if (node.type !== 'MemberExpression') return;
	return node.computed ? node.property.value : node.property.name;
}

function named(node, name) {
	return node.name === name || (node.object?.name === 'window' && property(node) === name);
}

function isAssignment(node) {
	return node.parent.type === 'AssignmentExpression' && node.parent.left === node;
}

function memberRule(message, matches) {
	return {
		meta: { type: 'problem' },
		create(context) {
			return {
				MemberExpression(node) {
					if (matches(node, property(node))) context.report({ node, message });
				}
			};
		}
	};
}

const noComponentStateAccess = memberRule(
	'Pass data and callbacks to components from the page.',
	(node, key) =>
		named(node.object, 'BS') &&
		['data', 'router', 'pages', 'limit', 'watched', 'storage'].includes(key)
);
const noDirectReport = memberRule(
	'Report errors through BS.logError.',
	(node, key) =>
		key === 'report' && property(node.object) === 'errors' && named(node.object.object, 'BS')
);
const noHtmlInJs = memberRule(
	'Put markup in a template and clone it with BS.templates.clone().',
	(node, key) =>
		key === 'insertAdjacentHTML' ||
		((key === 'innerHTML' || key === 'outerHTML') && isAssignment(node))
);
const noDirectTitle = memberRule(
	'Set the page title with BS.dom.setTitle().',
	(node, key) => key === 'title' && named(node.object, 'document') && isAssignment(node)
);

function attribute(node, name) {
	return node.attributes.find((attr) => attr.key.value.toLowerCase() === name)?.value?.value;
}

const templateIdPrefix = {
	meta: { type: 'problem' },
	create(context) {
		const owner = basename(dirname(context.filename));
		return {
			Tag(node) {
				if (node.name !== 'template') return;
				const id = attribute(node, 'id');
				if (
					id === owner ||
					(id?.startsWith(owner + '-') && id.length > owner.length + 1 && !/\s/.test(id))
				)
					return;
				context.report({
					node: node.openStart,
					message: 'Use a template id of "{{owner}}" or "{{owner}}-<name>".',
					data: { owner }
				});
			}
		};
	}
};

const uniqueTemplateRefs = {
	meta: { type: 'problem' },
	create(context) {
		const templates = [];
		return {
			Tag(node) {
				if (node.name === 'template') templates.push(new Set());
			},
			'Tag:exit'(node) {
				if (node.name === 'template') templates.pop();
			},
			Attribute(node) {
				const refs = templates.at(-1);
				if (!refs || node.key.value.toLowerCase() !== 'data-ref') return;
				const ref = node.value?.value.trim();
				if (!ref) context.report({ node, message: 'Give data-ref a non-empty name.' });
				else if (refs.has(ref))
					context.report({
						node,
						message: 'Duplicate data-ref "{{ref}}" in this template.',
						data: { ref }
					});
				else refs.add(ref);
			}
		};
	}
};

const nativeControls = {
	meta: { type: 'problem' },
	create(context) {
		return {
			Tag(node) {
				const role = attribute(node, 'role')?.trim().toLowerCase().split(/\s+/)[0];
				if (role === 'button' && node.name !== 'button') {
					context.report({
						node: node.openStart,
						message: 'Use a native <button> so OK works on the remote.'
					});
				}
				if ((role === 'combobox' || role === 'listbox') && node.name !== 'select') {
					context.report({
						node: node.openStart,
						message: 'Use a native <select> so the remote can change the selection.'
					});
				}
			}
		};
	}
};

const spriteIcons = {
	meta: { type: 'problem' },
	create(context) {
		return {
			Tag(node) {
				if (node.name !== 'svg') return;
				// Accessible descriptions don't draw anything.
				const children = node.children.filter(
					(child) =>
						child.type !== 'Comment' &&
						!(child.type === 'Text' && !child.value.trim()) &&
						child.name !== 'title' &&
						child.name !== 'desc'
				);
				const [use] = children;
				if (
					children.length === 1 &&
					use.name === 'use' &&
					attribute(use, 'href') === undefined &&
					/^#icon-[\w-]+$/.test(attribute(use, 'xlink:href'))
				)
					return;
				context.report({
					node: node.openStart,
					message: 'Use the shared icon sprite with <use xlink:href="#icon-…">.'
				});
			}
		};
	}
};

const noInlineHandlers = {
	meta: { type: 'problem' },
	create(context) {
		return {
			Attribute(node) {
				if (/^on[a-z]+$/i.test(node.key.value))
					context.report({ node, message: 'Attach event handlers in JavaScript.' });
			}
		};
	}
};

const noInlineScripts = {
	meta: { type: 'problem' },
	create(context) {
		return {
			ScriptTag(node) {
				context.report({ node: node.openStart, message: 'Load scripts in index.html.' });
			}
		};
	}
};

export default {
	// ESLint keys cached results by plugin version. Recheck unchanged files
	// whenever the implementation of a local rule changes.
	meta: { name: 'project', version: hash('sha256', readFileSync(import.meta.filename)) },
	rules: {
		'explain-any': explainAny,
		'no-type-suppression': noTypeSuppression,
		'e2e-fixture': e2eFixture,
		'icon-button-labels': iconButtonLabels,
		'no-component-state-access': noComponentStateAccess,
		'no-direct-report': noDirectReport,
		'no-html-in-js': noHtmlInJs,
		'no-direct-title': noDirectTitle,
		'template-id-prefix': templateIdPrefix,
		'unique-template-refs': uniqueTemplateRefs,
		'native-controls': nativeControls,
		'sprite-icons': spriteIcons,
		'no-inline-handlers': noInlineHandlers,
		'no-inline-scripts': noInlineScripts
	}
};
