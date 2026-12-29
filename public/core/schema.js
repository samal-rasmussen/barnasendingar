// @ts-check
(function (window) {
	'use strict';

	// Each schema is a function. A null result rejects the input. Collect a
	// few useful paths even when a parent recovers, without copying user data.
	/** @param {unknown} value @param {string} expected @param {string[]=} issues @param {string=} path */
	function invalid(value, expected, issues, path) {
		if (issues && issues.length < 5) {
			var actual = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
			issues.push((path || '$') + ' expected ' + expected + ', got ' + actual);
		}
		return null;
	}

	/** @param {unknown} value @returns {value is Record<string, unknown>} */
	function isObject(value) {
		return !!value && typeof value === 'object' && !Array.isArray(value);
	}

	/** @type {Window['BS']['schema']} */
	var schema = {
		string: function () {
			return function (value, issues, path) {
				return typeof value === 'string' ? value : invalid(value, 'string', issues, path);
			};
		},
		number: function () {
			return function (value, issues, path) {
				return typeof value === 'number' && isFinite(value)
					? value
					: invalid(value, 'finite number', issues, path);
			};
		},
		boolean: function () {
			return function (value, issues, path) {
				return typeof value === 'boolean' ? value : invalid(value, 'boolean', issues, path);
			};
		},
		picklist: function (choices) {
			return function (value, issues, path) {
				for (var i = 0; i < choices.length; i++) {
					if (choices[i] === value) return choices[i];
				}
				return invalid(value, 'one of [' + choices.join(', ') + ']', issues, path);
			};
		},
		/** @template {Record<string, Schema<unknown>>} S @param {S} shape @returns {Schema<Parsed<S>>} */
		object: function (shape) {
			var keys = Object.keys(shape);
			return function (value, issues, path) {
				if (!isObject(value)) return invalid(value, 'object', issues, path);
				/** @type {Record<string, unknown>} */
				var result = Object.create(null);
				for (var i = 0; i < keys.length; i++) {
					var key = keys[i];
					var field = Object.prototype.hasOwnProperty.call(value, key) ? value[key] : undefined;
					var parsed = shape[key](field, issues, (path || '$') + '.' + key);
					if (parsed === null) return null;
					result[key] = parsed;
				}
				// Each key now has the output of its own parser.
				return /** @type {Parsed<S>} */ (result);
			};
		},
		array: function (item, mode) {
			return function (value, issues, path) {
				if (!Array.isArray(value)) return invalid(value, 'array', issues, path);
				var result = [];
				for (var i = 0; i < value.length; i++) {
					var parsed = item(value[i], issues, (path || '$') + '[' + i + ']');
					if (parsed !== null) result.push(parsed);
					else if (mode !== 'skipInvalid') return null;
				}
				return result;
			};
		},
		/** @template T @param {Schema<T>} item @param {'skipInvalid'=} mode @returns {Schema<Record<string,T>>} */
		record: function (item, mode) {
			return function (value, issues, path) {
				if (!isObject(value)) return invalid(value, 'record', issues, path);
				/** @type {Record<string,T>} */
				var result = Object.create(null);
				var keys = Object.keys(value);
				for (var i = 0; i < keys.length; i++) {
					var key = keys[i];
					// Dictionary keys are user data too.
					var parsed = item(value[key], issues, (path || '$') + '[*]');
					if (parsed !== null) result[key] = parsed;
					else if (mode !== 'skipInvalid') return null;
				}
				return result;
			};
		},
		// Missing fields are normal. A malformed field also recovers, but
		// the inner parser records what failed before applying the default.
		optional: function (parse) {
			return function (value, issues, path) {
				if (value === undefined) return undefined;
				var parsed = parse(value, issues, path);
				return parsed === null ? undefined : parsed;
			};
		},
		fallback: function (parse, fallback) {
			return function (value, issues, path) {
				if (value === undefined) return fallback;
				var parsed = parse(value, issues, path);
				return parsed === null ? fallback : parsed;
			};
		},
		check: function (parse, expected, test) {
			return function (value, issues, path) {
				var parsed = parse(value, issues, path);
				return parsed === null || test(parsed) ? parsed : invalid(value, expected, issues, path);
			};
		},
		transform: function (parse, convert) {
			return function (value, issues, path) {
				var parsed = parse(value, issues, path);
				if (parsed === null) return null;
				return convert(parsed, function (field, expected) {
					invalid(
						isObject(value) ? value[field] : value,
						expected,
						issues,
						(path || '$') + '.' + field
					);
				});
			};
		}
	};
	window.BS.schema = schema;
})(window);
