'use strict';
// Escape % and _ so user text is matched literally inside a LIKE pattern.
const likePattern = (text) => `%${String(text).replace(/[\\%_]/g, '\\$&')}%`;
module.exports = { likePattern };
