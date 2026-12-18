const begin = async (client) => client.query("BEGIN");
const commit = async (client) => client.query("COMMIT");
const rollback = async (client) => client.query("ROLLBACK");

module.exports = { begin, commit, rollback };
