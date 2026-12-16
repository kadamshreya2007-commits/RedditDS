/**
 * RedditDS Backend - MySQL Vote Model
 * Atomic transaction handling one vote per user per post in the `votes` table
 * and keeping `posts.upvotes` / `posts.downvotes` synchronized.
 */

const { pool } = require("../config/db");

const VoteModel = {
  /**
   * Apply, toggle off, or switch a vote inside a MySQL transaction.
   *
   * @param {{ userId: number, postId: number, requestedDir: 1|-1 }} params
   * @returns {Promise<{ notFound?: boolean, postId: string, postOwnerId: string, postTitle: string, upvotes: number, downvotes: number, votes: number, userVote: -1|0|1, delta: number }>}
   */
  async toggleVote({ userId, postId, requestedDir }) {
    const requestedType = requestedDir === 1 ? "upvote" : "downvote";
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [postRows] = await connection.query(
        `SELECT id, user_id, title, upvotes, downvotes
         FROM posts
         WHERE id = ?
         FOR UPDATE`,
        [Number(postId)]
      );

      if (postRows.length === 0) {
        await connection.rollback();
        return { notFound: true };
      }

      const postRow = postRows[0];
      const [voteRows] = await connection.query(
        `SELECT id, vote_type
         FROM votes
         WHERE user_id = ? AND post_id = ?
         FOR UPDATE`,
        [Number(userId), Number(postId)]
      );

      const existing = voteRows.length > 0 ? voteRows[0] : null;
      const prevDir = existing ? (existing.vote_type === "upvote" ? 1 : -1) : 0;

      let nextDir = 0;
      let upDelta = 0;
      let downDelta = 0;

      if (!existing) {
        await connection.query(
          `INSERT INTO votes (user_id, post_id, vote_type) VALUES (?, ?, ?)`,
          [Number(userId), Number(postId), requestedType]
        );
        nextDir = requestedDir;
        if (requestedDir === 1) upDelta = 1;
        else downDelta = 1;
      } else if (existing.vote_type === requestedType) {
        await connection.query(
          `DELETE FROM votes WHERE id = ?`,
          [existing.id]
        );
        nextDir = 0;
        if (requestedDir === 1) upDelta = -1;
        else downDelta = -1;
      } else {
        await connection.query(
          `UPDATE votes SET vote_type = ? WHERE id = ?`,
          [requestedType, existing.id]
        );
        nextDir = requestedDir;
        if (requestedDir === 1) {
          upDelta = 1;
          downDelta = -1;
        } else {
          upDelta = -1;
          downDelta = 1;
        }
      }

      const nextUpvotes = Math.max(0, Number(postRow.upvotes || 0) + upDelta);
      const nextDownvotes = Math.max(0, Number(postRow.downvotes || 0) + downDelta);

      await connection.query(
        `UPDATE posts SET upvotes = ?, downvotes = ? WHERE id = ?`,
        [nextUpvotes, nextDownvotes, Number(postId)]
      );

      await connection.commit();

      return {
        notFound: false,
        postId: String(postRow.id),
        postOwnerId: String(postRow.user_id),
        postTitle: postRow.title,
        upvotes: nextUpvotes,
        downvotes: nextDownvotes,
        votes: nextUpvotes - nextDownvotes,
        userVote: nextDir,
        delta: nextDir - prevDir
      };
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }
};

module.exports = VoteModel;
