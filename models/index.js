/**
 * RedditDS Backend - Models Registry
 * Exports MySQL database models, seeder, and synchronized runtime Data Structures.
 */

const runtimeDS = require("./dataStore");
const { RuntimeDataStructures, calculateTrendingScore } = require("./dataStore");
const UserModel = require("./userModel");
const PostModel = require("./postModel");
const VoteModel = require("./voteModel");
const CommentModel = require("./commentModel");
const NotificationModel = require("./notificationModel");
const { seedDatabaseIfEmpty } = require("./seedDatabase");

module.exports = {
  UserModel,
  PostModel,
  VoteModel,
  CommentModel,
  NotificationModel,
  seedDatabaseIfEmpty,
  dataStore: runtimeDS,
  RuntimeDataStructures,
  calculateTrendingScore
};
