const crypto = require("crypto");
const { pool, query } = require("../config/db");

const ROTATION_GRACE_WINDOW_MS = Number(
  process.env.REFRESH_GRACE_WINDOW_MS || 15000,
);

const hashToken = (rawToken) =>
  crypto.createHash("sha256").update(String(rawToken)).digest("hex");

const createToken = async ({ id, userId, familyId, rawToken, expiresAt }) => {
  const tokenHash = hashToken(rawToken);
  const result = await query(
    `INSERT INTO refresh_tokens (id, user_id, family_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, user_id, family_id, expires_at, created_at`,
    [id, userId, familyId, tokenHash, expiresAt],
  );
  return result.rows[0];
};

const purgeExpiredOrStale = async () => {
  await query(
    `DELETE FROM refresh_tokens
     WHERE expires_at < NOW()
        OR (revoked_at IS NOT NULL AND revoked_at < NOW() - INTERVAL '1 day')`,
  );
};

/**
 * Atomically rotates an active refresh token or handles grace-window / reuse detection.
 * Must run inside a transaction with FOR UPDATE row locking so concurrent requests
 * presenting the same token cannot both mint competing successors.
 *
 * @returns {Promise<
 *   | { status: "rotated", userId: string, familyId: string, newJti: string, newToken: string }
 *   | { status: "grace", userId: string, familyId: string }
 *   | { status: "invalid", reason: string }
 *   | { status: "reuse_detected", familyId: string }
 * >}
 */
const consumeOrRotate = async ({ jti, rawToken, mintReplacement }) => {
  const client = await pool.connect();
  const presentedHash = hashToken(rawToken);

  try {
    await client.query("BEGIN");

    const rowRes = await client.query(
      `SELECT id, user_id, family_id, token_hash, expires_at, revoked_at, replaced_by_id
       FROM refresh_tokens
       WHERE id = $1
       FOR UPDATE`,
      [jti],
    );

    const row = rowRes.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return { status: "invalid", reason: "Token record not found" };
    }

    if (row.token_hash !== presentedHash) {
      await client.query(
        `UPDATE refresh_tokens
         SET revoked_at = COALESCE(revoked_at, NOW()), replaced_by_id = NULL
         WHERE family_id = $1 AND revoked_at IS NULL`,
        [row.family_id],
      );
      await client.query("COMMIT");
      return { status: "reuse_detected", familyId: row.family_id };
    }

    if (new Date(row.expires_at).getTime() <= Date.now()) {
      await client.query("ROLLBACK");
      return { status: "invalid", reason: "Refresh token expired" };
    }

    // Already rotated or revoked
    if (row.revoked_at) {
      const revokedAgoMs = Date.now() - new Date(row.revoked_at).getTime();
      const withinGrace =
        Boolean(row.replaced_by_id) && revokedAgoMs <= ROTATION_GRACE_WINDOW_MS;

      if (withinGrace) {
        const successorRes = await client.query(
          `SELECT id
           FROM refresh_tokens
           WHERE family_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
           LIMIT 1`,
          [row.family_id],
        );

        if (successorRes.rows.length > 0) {
          await client.query("COMMIT");
          return {
            status: "grace",
            userId: row.user_id,
            familyId: row.family_id,
          };
        }
      }

      // Replay outside grace window or after explicit family logout -> revoke entire family
      await client.query(
        `UPDATE refresh_tokens
         SET revoked_at = COALESCE(revoked_at, NOW()), replaced_by_id = NULL
         WHERE family_id = $1 AND revoked_at IS NULL`,
        [row.family_id],
      );
      await client.query("COMMIT");
      return { status: "reuse_detected", familyId: row.family_id };
    }

    // Active token: mint successor and atomically mark current as rotated
    const { newJti, newToken, expiresAt } = await mintReplacement({
      userId: row.user_id,
      familyId: row.family_id,
    });

    await client.query(
      `UPDATE refresh_tokens
       SET revoked_at = NOW(), replaced_by_id = $2
       WHERE id = $1`,
      [row.id, newJti],
    );

    await client.query(
      `INSERT INTO refresh_tokens (id, user_id, family_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [newJti, row.user_id, row.family_id, hashToken(newToken), expiresAt],
    );

    await client.query("COMMIT");
    return {
      status: "rotated",
      userId: row.user_id,
      familyId: row.family_id,
      newJti,
      newToken,
    };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Ignore rollback error
    }
    throw err;
  } finally {
    client.release();
  }
};

const revokeFamilyByToken = async (rawToken) => {
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);
  await query(
    `UPDATE refresh_tokens
     SET revoked_at = NOW(), replaced_by_id = NULL
     WHERE family_id IN (
       SELECT family_id FROM refresh_tokens WHERE token_hash = $1
     )
       AND revoked_at IS NULL`,
    [tokenHash],
  );
};

const revokeAllForUser = async (userId, dbClient = null) => {
  if (!userId) return;
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  await exec(
    `UPDATE refresh_tokens
     SET revoked_at = COALESCE(revoked_at, NOW()), replaced_by_id = NULL
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId],
  );
};

module.exports = {
  ROTATION_GRACE_WINDOW_MS,
  hashToken,
  createToken,
  purgeExpiredOrStale,
  consumeOrRotate,
  revokeFamilyByToken,
  revokeAllForUser,
};
